from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Form
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime
import base64
from emergentintegrations.llm.chat import LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# AI Configuration
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Create the main app without a prefix
app = FastAPI(title="Sydney Travel Companion API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Define Models
class Photo(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    base64_data: str
    filename: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    location: Optional[Dict[str, float]] = None  # {"lat": float, "lng": float}
    activity: Optional[str] = None
    notes: Optional[str] = None

class PhotoCreate(BaseModel):
    base64_data: str
    filename: str
    location: Optional[Dict[str, float]] = None
    activity: Optional[str] = None
    notes: Optional[str] = None

class TravelActivity(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    location: str
    date: datetime
    time: Optional[str] = None
    notes: Optional[str] = None
    transport_info: Optional[Dict[str, Any]] = None
    estimated_cost: Optional[float] = None

class TravelPlan(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    start_date: datetime
    end_date: datetime
    activities: List[TravelActivity] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)

class TravelPlanCreate(BaseModel):
    title: str
    start_date: datetime
    end_date: datetime
    activities: List[TravelActivity] = []

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    message: str
    response: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    language: str = "en"  # "en" for English, "hi" for Hindi

class ChatRequest(BaseModel):
    session_id: str
    message: str
    language: str = "en"

# AI Chat functionality
async def get_ai_response(message: str, session_id: str, language: str = "en") -> str:
    """Get response from AI assistant"""
    try:
        # Create system message based on language
        if language == "hi":
            system_message = """आप एक दोस्ताना सिडनी यात्रा गाइड हैं। आप सिडनी के बारे में सभी जानकारी देते हैं जैसे:
- परिवहन विकल्प (बस, मेट्रो, फेरी) और लागत
- दर्शनीय स्थल और उनकी जानकारी
- रेस्तराँ और खाने की सिफारिशें  
- सुरक्षा सुझाव
- मौसम और समय की जानकारी
हमेशा मैत्रीपूर्ण और मददगार टोन में जवाब दें।"""
        else:
            system_message = """You are a friendly Sydney travel guide and assistant. You help visitors with:
- Transport options (buses, metro, ferry) with costs and times
- Attractions and historical information
- Restaurant and food recommendations
- Safety tips and advice
- Weather and timing information
- Opening hours and ticket prices
Always respond in a conversational, helpful tone that works for both older and younger travelers."""

        # Initialize chat with the AI
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message=system_message
        ).with_model("openai", "gpt-4o")

        # Create user message
        user_message = UserMessage(text=message)
        
        # Send message and get response
        response = await chat.send_message(user_message)
        
        return response
        
    except Exception as e:
        logging.error(f"AI chat error: {str(e)}")
        if language == "hi":
            return "माफ करें, अभी मैं आपकी मदद नहीं कर सकता। कृपया बाद में कोशिश करें।"
        else:
            return "Sorry, I'm having trouble right now. Please try again in a moment."

# API Routes

@api_router.get("/")
async def root():
    return {"message": "Sydney Travel Companion API", "version": "1.0.0"}

# Photo Journal Routes
@api_router.post("/photos", response_model=Photo)
async def create_photo(photo: PhotoCreate):
    """Create a new photo entry"""
    photo_obj = Photo(**photo.dict())
    await db.photos.insert_one(photo_obj.dict())
    return photo_obj

@api_router.get("/photos", response_model=List[Photo])
async def get_photos(activity: Optional[str] = None, date: Optional[str] = None):
    """Get all photos, optionally filtered by activity or date"""
    query = {}
    if activity:
        query["activity"] = activity
    if date:
        # Filter by date (YYYY-MM-DD format)
        start_date = datetime.fromisoformat(date + "T00:00:00")
        end_date = datetime.fromisoformat(date + "T23:59:59")
        query["timestamp"] = {"$gte": start_date, "$lte": end_date}
    
    photos = await db.photos.find(query).sort("timestamp", -1).to_list(1000)
    return [Photo(**photo) for photo in photos]

@api_router.delete("/photos/{photo_id}")
async def delete_photo(photo_id: str):
    """Delete a photo"""
    result = await db.photos.delete_one({"id": photo_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Photo not found")
    return {"message": "Photo deleted successfully"}

# Travel Planner Routes
@api_router.post("/travel-plans", response_model=TravelPlan)
async def create_travel_plan(plan: TravelPlanCreate):
    """Create a new travel plan"""
    plan_obj = TravelPlan(**plan.dict())
    await db.travel_plans.insert_one(plan_obj.dict())
    return plan_obj

@api_router.get("/travel-plans", response_model=List[TravelPlan])
async def get_travel_plans():
    """Get all travel plans"""
    plans = await db.travel_plans.find().sort("created_at", -1).to_list(100)
    return [TravelPlan(**plan) for plan in plans]

@api_router.get("/travel-plans/{plan_id}", response_model=TravelPlan)
async def get_travel_plan(plan_id: str):
    """Get a specific travel plan"""
    plan = await db.travel_plans.find_one({"id": plan_id})
    if not plan:
        raise HTTPException(status_code=404, detail="Travel plan not found")
    return TravelPlan(**plan)

@api_router.put("/travel-plans/{plan_id}", response_model=TravelPlan)
async def update_travel_plan(plan_id: str, plan_update: TravelPlanCreate):
    """Update a travel plan"""
    result = await db.travel_plans.update_one(
        {"id": plan_id},
        {"$set": plan_update.dict()}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Travel plan not found")
    
    updated_plan = await db.travel_plans.find_one({"id": plan_id})
    return TravelPlan(**updated_plan)

@api_router.delete("/travel-plans/{plan_id}")
async def delete_travel_plan(plan_id: str):
    """Delete a travel plan"""
    result = await db.travel_plans.delete_one({"id": plan_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Travel plan not found")
    return {"message": "Travel plan deleted successfully"}

# Chat/AI Assistant Routes
@api_router.post("/chat", response_model=ChatMessage)
async def chat_with_assistant(chat_request: ChatRequest):
    """Chat with the AI travel assistant"""
    try:
        # Get AI response
        ai_response = await get_ai_response(
            chat_request.message, 
            chat_request.session_id, 
            chat_request.language
        )
        
        # Save chat message to database
        chat_message = ChatMessage(
            session_id=chat_request.session_id,
            message=chat_request.message,
            response=ai_response,
            language=chat_request.language
        )
        
        await db.chat_messages.insert_one(chat_message.dict())
        
        return chat_message
        
    except Exception as e:
        logging.error(f"Chat error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to process chat message")

@api_router.get("/chat/{session_id}", response_model=List[ChatMessage])
async def get_chat_history(session_id: str):
    """Get chat history for a session"""
    messages = await db.chat_messages.find({"session_id": session_id}).sort("timestamp", 1).to_list(1000)
    return [ChatMessage(**message) for message in messages]

# Location and Transport Routes
@api_router.get("/transport/{from_location}/{to_location}")
async def get_transport_options(from_location: str, to_location: str):
    """Get transport options between two locations"""
    # This would integrate with Sydney transport APIs
    # For now, return mock data
    return {
        "options": [
            {
                "type": "Train",
                "duration": "25 minutes",
                "cost": "$4.20",
                "details": "Take T1 Western Line",
                "walking": "5 min walk to station"
            },
            {
                "type": "Bus", 
                "duration": "35 minutes",
                "cost": "$3.80",
                "details": "Route 380",
                "walking": "3 min walk to bus stop"
            },
            {
                "type": "Ferry",
                "duration": "20 minutes", 
                "cost": "$6.50",
                "details": "Circular Quay Ferry",
                "walking": "8 min walk to wharf"
            }
        ]
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()