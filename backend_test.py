#!/usr/bin/env python3
"""
Backend API Testing for Sydney Travel Companion
Tests all core APIs: AI Chat, Photo Journal, Travel Planner, and Transport
"""

import requests
import json
import base64
import uuid
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv('/app/frontend/.env')

# Get backend URL from environment
BACKEND_URL = os.getenv('EXPO_PUBLIC_BACKEND_URL', 'http://localhost:8001')
API_BASE = f"{BACKEND_URL}/api"

print(f"Testing backend at: {API_BASE}")

class BackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = {
            'health_check': False,
            'ai_chat_english': False,
            'ai_chat_hindi': False,
            'photo_create': False,
            'photo_retrieve': False,
            'photo_delete': False,
            'travel_plan_create': False,
            'travel_plan_retrieve': False,
            'travel_plan_update': False,
            'travel_plan_delete': False,
            'transport_api': False
        }
        self.created_resources = {
            'photos': [],
            'travel_plans': [],
            'chat_sessions': []
        }

    def test_health_check(self):
        """Test basic API health check"""
        print("\n=== Testing Health Check ===")
        try:
            response = self.session.get(f"{API_BASE}/")
            print(f"Status Code: {response.status_code}")
            print(f"Response: {response.json()}")
            
            if response.status_code == 200:
                data = response.json()
                if "Sydney Travel Companion API" in data.get("message", ""):
                    self.test_results['health_check'] = True
                    print("✅ Health check passed")
                    return True
            
            print("❌ Health check failed")
            return False
            
        except Exception as e:
            print(f"❌ Health check error: {str(e)}")
            return False

    def test_ai_chat_english(self):
        """Test AI chat functionality in English"""
        print("\n=== Testing AI Chat (English) ===")
        try:
            session_id = str(uuid.uuid4())
            self.created_resources['chat_sessions'].append(session_id)
            
            chat_data = {
                "session_id": session_id,
                "message": "What are the best attractions to visit in Sydney?",
                "language": "en"
            }
            
            response = self.session.post(f"{API_BASE}/chat", json=chat_data)
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"AI Response: {data.get('response', '')[:200]}...")
                
                # Check if response contains travel-related content
                response_text = data.get('response', '').lower()
                if any(keyword in response_text for keyword in ['sydney', 'harbour', 'opera', 'bridge', 'attraction']):
                    self.test_results['ai_chat_english'] = True
                    print("✅ AI Chat (English) working correctly")
                    return True
                else:
                    print("❌ AI response doesn't seem travel-related")
            else:
                print(f"❌ AI Chat failed with status {response.status_code}")
                print(f"Error: {response.text}")
            
            return False
            
        except Exception as e:
            print(f"❌ AI Chat (English) error: {str(e)}")
            return False

    def test_ai_chat_hindi(self):
        """Test AI chat functionality in Hindi"""
        print("\n=== Testing AI Chat (Hindi) ===")
        try:
            session_id = str(uuid.uuid4())
            self.created_resources['chat_sessions'].append(session_id)
            
            chat_data = {
                "session_id": session_id,
                "message": "सिडनी में सबसे अच्छी जगहें कौन सी हैं?",
                "language": "hi"
            }
            
            response = self.session.post(f"{API_BASE}/chat", json=chat_data)
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"AI Response: {data.get('response', '')[:200]}...")
                
                # Check if we got a response
                if data.get('response') and len(data.get('response', '')) > 10:
                    self.test_results['ai_chat_hindi'] = True
                    print("✅ AI Chat (Hindi) working correctly")
                    return True
                else:
                    print("❌ AI response too short or empty")
            else:
                print(f"❌ AI Chat (Hindi) failed with status {response.status_code}")
                print(f"Error: {response.text}")
            
            return False
            
        except Exception as e:
            print(f"❌ AI Chat (Hindi) error: {str(e)}")
            return False

    def test_photo_create(self):
        """Test photo creation with base64 data"""
        print("\n=== Testing Photo Creation ===")
        try:
            # Create a simple base64 encoded image (1x1 pixel PNG)
            sample_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
            
            photo_data = {
                "base64_data": sample_image_b64,
                "filename": "test_sydney_harbour.jpg",
                "location": {"lat": -33.8568, "lng": 151.2153},
                "activity": "Sightseeing",
                "notes": "Beautiful view of Sydney Harbour Bridge"
            }
            
            response = self.session.post(f"{API_BASE}/photos", json=photo_data)
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                photo_id = data.get('id')
                self.created_resources['photos'].append(photo_id)
                print(f"✅ Photo created successfully with ID: {photo_id}")
                self.test_results['photo_create'] = True
                return True
            else:
                print(f"❌ Photo creation failed with status {response.status_code}")
                print(f"Error: {response.text}")
            
            return False
            
        except Exception as e:
            print(f"❌ Photo creation error: {str(e)}")
            return False

    def test_photo_retrieve(self):
        """Test photo retrieval with filters"""
        print("\n=== Testing Photo Retrieval ===")
        try:
            # Test getting all photos
            response = self.session.get(f"{API_BASE}/photos")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                photos = response.json()
                print(f"Retrieved {len(photos)} photos")
                
                # Test filtering by activity
                response_filtered = self.session.get(f"{API_BASE}/photos?activity=Sightseeing")
                if response_filtered.status_code == 200:
                    filtered_photos = response_filtered.json()
                    print(f"Filtered photos by activity: {len(filtered_photos)}")
                    self.test_results['photo_retrieve'] = True
                    print("✅ Photo retrieval working correctly")
                    return True
            
            print(f"❌ Photo retrieval failed with status {response.status_code}")
            return False
            
        except Exception as e:
            print(f"❌ Photo retrieval error: {str(e)}")
            return False

    def test_photo_delete(self):
        """Test photo deletion"""
        print("\n=== Testing Photo Deletion ===")
        try:
            if not self.created_resources['photos']:
                print("❌ No photos to delete")
                return False
            
            photo_id = self.created_resources['photos'][0]
            response = self.session.delete(f"{API_BASE}/photos/{photo_id}")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                print("✅ Photo deleted successfully")
                self.test_results['photo_delete'] = True
                self.created_resources['photos'].remove(photo_id)
                return True
            else:
                print(f"❌ Photo deletion failed with status {response.status_code}")
            
            return False
            
        except Exception as e:
            print(f"❌ Photo deletion error: {str(e)}")
            return False

    def test_travel_plan_create(self):
        """Test travel plan creation"""
        print("\n=== Testing Travel Plan Creation ===")
        try:
            plan_data = {
                "title": "Sydney Weekend Adventure",
                "start_date": (datetime.now() + timedelta(days=7)).isoformat(),
                "end_date": (datetime.now() + timedelta(days=9)).isoformat(),
                "activities": [
                    {
                        "title": "Visit Sydney Opera House",
                        "location": "Sydney Opera House",
                        "date": (datetime.now() + timedelta(days=7)).isoformat(),
                        "time": "10:00 AM",
                        "notes": "Book guided tour in advance",
                        "estimated_cost": 45.0
                    },
                    {
                        "title": "Harbour Bridge Climb",
                        "location": "Sydney Harbour Bridge",
                        "date": (datetime.now() + timedelta(days=8)).isoformat(),
                        "time": "2:00 PM",
                        "notes": "Bring camera for amazing views",
                        "estimated_cost": 174.0
                    }
                ]
            }
            
            response = self.session.post(f"{API_BASE}/travel-plans", json=plan_data)
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                plan_id = data.get('id')
                self.created_resources['travel_plans'].append(plan_id)
                print(f"✅ Travel plan created successfully with ID: {plan_id}")
                print(f"Plan has {len(data.get('activities', []))} activities")
                self.test_results['travel_plan_create'] = True
                return True
            else:
                print(f"❌ Travel plan creation failed with status {response.status_code}")
                print(f"Error: {response.text}")
            
            return False
            
        except Exception as e:
            print(f"❌ Travel plan creation error: {str(e)}")
            return False

    def test_travel_plan_retrieve(self):
        """Test travel plan retrieval"""
        print("\n=== Testing Travel Plan Retrieval ===")
        try:
            # Test getting all travel plans
            response = self.session.get(f"{API_BASE}/travel-plans")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                plans = response.json()
                print(f"Retrieved {len(plans)} travel plans")
                
                # Test getting specific plan if we have one
                if self.created_resources['travel_plans']:
                    plan_id = self.created_resources['travel_plans'][0]
                    response_specific = self.session.get(f"{API_BASE}/travel-plans/{plan_id}")
                    if response_specific.status_code == 200:
                        specific_plan = response_specific.json()
                        print(f"Retrieved specific plan: {specific_plan.get('title')}")
                        self.test_results['travel_plan_retrieve'] = True
                        print("✅ Travel plan retrieval working correctly")
                        return True
                else:
                    self.test_results['travel_plan_retrieve'] = True
                    print("✅ Travel plan retrieval working correctly")
                    return True
            
            print(f"❌ Travel plan retrieval failed with status {response.status_code}")
            return False
            
        except Exception as e:
            print(f"❌ Travel plan retrieval error: {str(e)}")
            return False

    def test_travel_plan_update(self):
        """Test travel plan update"""
        print("\n=== Testing Travel Plan Update ===")
        try:
            if not self.created_resources['travel_plans']:
                print("❌ No travel plans to update")
                return False
            
            plan_id = self.created_resources['travel_plans'][0]
            update_data = {
                "title": "Sydney Extended Weekend Adventure",
                "start_date": (datetime.now() + timedelta(days=7)).isoformat(),
                "end_date": (datetime.now() + timedelta(days=10)).isoformat(),
                "activities": [
                    {
                        "title": "Visit Sydney Opera House",
                        "location": "Sydney Opera House",
                        "date": (datetime.now() + timedelta(days=7)).isoformat(),
                        "time": "10:00 AM",
                        "notes": "Book guided tour in advance",
                        "estimated_cost": 45.0
                    }
                ]
            }
            
            response = self.session.put(f"{API_BASE}/travel-plans/{plan_id}", json=update_data)
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"✅ Travel plan updated successfully: {data.get('title')}")
                self.test_results['travel_plan_update'] = True
                return True
            else:
                print(f"❌ Travel plan update failed with status {response.status_code}")
                print(f"Error: {response.text}")
            
            return False
            
        except Exception as e:
            print(f"❌ Travel plan update error: {str(e)}")
            return False

    def test_travel_plan_delete(self):
        """Test travel plan deletion"""
        print("\n=== Testing Travel Plan Deletion ===")
        try:
            if not self.created_resources['travel_plans']:
                print("❌ No travel plans to delete")
                return False
            
            plan_id = self.created_resources['travel_plans'][0]
            response = self.session.delete(f"{API_BASE}/travel-plans/{plan_id}")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                print("✅ Travel plan deleted successfully")
                self.test_results['travel_plan_delete'] = True
                self.created_resources['travel_plans'].remove(plan_id)
                return True
            else:
                print(f"❌ Travel plan deletion failed with status {response.status_code}")
            
            return False
            
        except Exception as e:
            print(f"❌ Travel plan deletion error: {str(e)}")
            return False

    def test_transport_api(self):
        """Test transport options API"""
        print("\n=== Testing Transport API ===")
        try:
            from_location = "Circular Quay"
            to_location = "Bondi Beach"
            
            response = self.session.get(f"{API_BASE}/transport/{from_location}/{to_location}")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                options = data.get('options', [])
                print(f"Found {len(options)} transport options")
                
                for option in options:
                    print(f"- {option.get('type')}: {option.get('duration')} ({option.get('cost')})")
                
                if len(options) > 0:
                    self.test_results['transport_api'] = True
                    print("✅ Transport API working correctly")
                    return True
                else:
                    print("❌ No transport options returned")
            else:
                print(f"❌ Transport API failed with status {response.status_code}")
            
            return False
            
        except Exception as e:
            print(f"❌ Transport API error: {str(e)}")
            return False

    def cleanup_resources(self):
        """Clean up any remaining test resources"""
        print("\n=== Cleaning up test resources ===")
        
        # Clean up remaining photos
        for photo_id in self.created_resources['photos']:
            try:
                self.session.delete(f"{API_BASE}/photos/{photo_id}")
                print(f"Cleaned up photo: {photo_id}")
            except:
                pass
        
        # Clean up remaining travel plans
        for plan_id in self.created_resources['travel_plans']:
            try:
                self.session.delete(f"{API_BASE}/travel-plans/{plan_id}")
                print(f"Cleaned up travel plan: {plan_id}")
            except:
                pass

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Sydney Travel Companion Backend API Tests")
        print("=" * 60)
        
        # Run tests in order
        tests = [
            ('Health Check', self.test_health_check),
            ('AI Chat (English)', self.test_ai_chat_english),
            ('AI Chat (Hindi)', self.test_ai_chat_hindi),
            ('Photo Creation', self.test_photo_create),
            ('Photo Retrieval', self.test_photo_retrieve),
            ('Photo Deletion', self.test_photo_delete),
            ('Travel Plan Creation', self.test_travel_plan_create),
            ('Travel Plan Retrieval', self.test_travel_plan_retrieve),
            ('Travel Plan Update', self.test_travel_plan_update),
            ('Travel Plan Deletion', self.test_travel_plan_delete),
            ('Transport API', self.test_transport_api)
        ]
        
        for test_name, test_func in tests:
            try:
                test_func()
            except Exception as e:
                print(f"❌ {test_name} failed with exception: {str(e)}")
        
        # Cleanup
        self.cleanup_resources()
        
        # Print summary
        self.print_summary()

    def print_summary(self):
        """Print test results summary"""
        print("\n" + "=" * 60)
        print("🏁 TEST RESULTS SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results.values() if result)
        total = len(self.test_results)
        
        print(f"Overall: {passed}/{total} tests passed")
        print()
        
        for test_name, result in self.test_results.items():
            status = "✅ PASS" if result else "❌ FAIL"
            print(f"{test_name.replace('_', ' ').title()}: {status}")
        
        print("\n" + "=" * 60)
        
        if passed == total:
            print("🎉 All tests passed! Backend API is working correctly.")
        else:
            print(f"⚠️  {total - passed} test(s) failed. Please check the issues above.")

if __name__ == "__main__":
    tester = BackendTester()
    tester.run_all_tests()