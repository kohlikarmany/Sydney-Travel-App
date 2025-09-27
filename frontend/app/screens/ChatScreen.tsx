import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../index';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function ChatScreen() {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [language, setLanguage] = useState('en'); // 'en' or 'hi'
  const [sessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const scrollViewRef = useRef();

  useEffect(() => {
    loadChatHistory();
    addWelcomeMessage();
  }, []);

  const loadChatHistory = async () => {
    try {
      const storedMessages = await AsyncStorage.getItem(`chat_${sessionId}`);
      if (storedMessages) {
        setMessages(JSON.parse(storedMessages));
      }
    } catch (error) {
      console.error('Error loading chat history:', error);
    }
  };

  const addWelcomeMessage = () => {
    const welcomeMessage = {
      id: 'welcome',
      type: 'assistant',
      text: language === 'hi' 
        ? 'नमस्ते! मैं आपका सिडनी यात्रा सहायक हूँ। मैं आपको परिवहन, दर्शनीय स्थल, रेस्तराँ और यात्रा सुझावों के बारे में मदद कर सकता हूँ। आप मुझसे कुछ भी पूछ सकते हैं!'
        : 'Hello! I\'m your Sydney travel assistant. I can help you with transport options, attractions, restaurants, and travel tips. What would you like to know about Sydney?',
      timestamp: new Date().toISOString(),
    };

    setMessages([welcomeMessage]);
  };

  const sendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage = {
      id: Date.now().toString(),
      type: 'user',
      text: inputMessage.trim(),
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInputMessage('');
    setIsLoading(true);

    try {
      // Save to local storage
      await AsyncStorage.setItem(`chat_${sessionId}`, JSON.stringify(updatedMessages));
      
      // Send to backend
      const response = await fetch(`${BACKEND_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          session_id: sessionId,
          message: userMessage.text,
          language: language,
        }),
      });

      if (response.ok) {
        const chatResponse = await response.json();
        
        const assistantMessage = {
          id: chatResponse.id,
          type: 'assistant',
          text: chatResponse.response,
          timestamp: chatResponse.timestamp,
        };

        const finalMessages = [...updatedMessages, assistantMessage];
        setMessages(finalMessages);
        await AsyncStorage.setItem(`chat_${sessionId}`, JSON.stringify(finalMessages));
        
        // Save last chat message for home screen
        await AsyncStorage.setItem('lastChatMessage', JSON.stringify({
          text: assistantMessage.text.substring(0, 100) + '...',
          timestamp: assistantMessage.timestamp,
        }));
      } else {
        throw new Error('Failed to get response');
      }
    } catch (error) {
      console.error('Chat error:', error);
      
      // Offline fallback response
      const fallbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        text: language === 'hi' 
          ? 'माफ करें, मैं अभी ऑफलाइन हूँ। कृपया बाद में कोशिश करें।'
          : 'Sorry, I\'m currently offline. Please try again when you have an internet connection.',
        timestamp: new Date().toISOString(),
      };

      const finalMessages = [...updatedMessages, fallbackMessage];
      setMessages(finalMessages);
      await AsyncStorage.setItem(`chat_${sessionId}`, JSON.stringify(finalMessages));
    } finally {
      setIsLoading(false);
    }
  };

  const toggleLanguage = async () => {
    const newLanguage = language === 'en' ? 'hi' : 'en';
    setLanguage(newLanguage);
    
    // Clear current chat and add new welcome message
    setMessages([]);
    setTimeout(() => {
      const welcomeMessage = {
        id: 'welcome',
        type: 'assistant',
        text: newLanguage === 'hi' 
          ? 'नमस्ते! मैं आपका सिडनी यात्रा सहायक हूँ। मैं आपको परिवहन, दर्शनीय स्थल, रेस्तराँ और यात्रा सुझावों के बारे में मदद कर सकता हूँ। आप मुझसे कुछ भी पूछ सकते हैं!'
          : 'Hello! I\'m your Sydney travel assistant. I can help you with transport options, attractions, restaurants, and travel tips. What would you like to know about Sydney?',
        timestamp: new Date().toISOString(),
      };
      setMessages([welcomeMessage]);
    }, 100);
  };

  const clearChat = () => {
    Alert.alert(
      'Clear Chat',
      'Are you sure you want to clear all messages?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            setMessages([]);
            AsyncStorage.removeItem(`chat_${sessionId}`);
            addWelcomeMessage();
          },
        },
      ]
    );
  };

  const MessageBubble = ({ message }) => {
    const isUser = message.type === 'user';
    
    return (
      <View style={[
        styles.messageContainer,
        isUser ? styles.userMessageContainer : styles.assistantMessageContainer
      ]}>
        <View style={[
          styles.messageBubble,
          isUser ? styles.userBubble : styles.assistantBubble
        ]}>
          <Text style={[
            styles.messageText,
            isUser ? styles.userText : styles.assistantText
          ]}>
            {message.text}
          </Text>
        </View>
        <Text style={styles.messageTime}>
          {new Date(message.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })}
        </Text>
      </View>
    );
  };

  const SuggestedQuestions = () => {
    const suggestions = language === 'hi' ? [
      'सिडनी में क्या देखना चाहिए?',
      'ऑपेरा हाउस कैसे जाएं?',
      'अच्छे रेस्तराँ कहाँ हैं?',
      'परिवहन की लागत क्या है?'
    ] : [
      'What should I see in Sydney?',
      'How to get to Opera House?',
      'Best restaurants nearby?',
      'Transport cost information?'
    ];

    return (
      <View style={styles.suggestionsContainer}>
        <Text style={styles.suggestionsTitle}>
          {language === 'hi' ? 'सुझावित प्रश्न:' : 'Quick questions:'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {suggestions.map((question, index) => (
            <TouchableOpacity
              key={index}
              style={styles.suggestionChip}
              onPress={() => setInputMessage(question)}
            >
              <Text style={styles.suggestionText}>{question}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.statusDot} />
          <Text style={styles.headerTitle}>
            {language === 'hi' ? 'यात्रा सहायक' : 'Travel Assistant'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerButton} onPress={toggleLanguage}>
            <Text style={styles.languageButton}>
              {language === 'hi' ? 'EN' : 'हि'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton} onPress={clearChat}>
            <Ionicons name="trash-outline" size={20} color={theme.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd()}
      >
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        
        {isLoading && (
          <View style={styles.loadingContainer}>
            <View style={styles.loadingBubble}>
              <View style={styles.typingIndicator}>
                <View style={styles.typingDot} />
                <View style={styles.typingDot} />
                <View style={styles.typingDot} />
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Suggestions (show when no messages except welcome) */}
      {messages.length <= 1 && <SuggestedQuestions />}

      {/* Input */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.textInput}
          value={inputMessage}
          onChangeText={setInputMessage}
          placeholder={language === 'hi' ? 'अपना प्रश्न टाइप करें...' : 'Type your question...'}
          placeholderTextColor={theme.textSecondary}
          multiline
          maxLength={500}
          onSubmitEditing={sendMessage}
        />
        <TouchableOpacity
          style={[styles.sendButton, { opacity: inputMessage.trim() ? 1 : 0.5 }]}
          onPress={sendMessage}
          disabled={!inputMessage.trim() || isLoading}
        >
          <Ionicons 
            name={isLoading ? 'hourglass' : 'send'} 
            size={20} 
            color="#fff" 
          />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.primary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    marginLeft: 16,
    padding: 4,
  },
  languageButton: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.primary,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  messageContainer: {
    marginVertical: 4,
  },
  userMessageContainer: {
    alignItems: 'flex-end',
  },
  assistantMessageContainer: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    marginBottom: 4,
  },
  userBubble: {
    backgroundColor: theme.primary,
    borderBottomRightRadius: 6,
  },
  assistantBubble: {
    backgroundColor: theme.surface,
    borderBottomLeftRadius: 6,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userText: {
    color: '#fff',
  },
  assistantText: {
    color: theme.primary,
  },
  messageTime: {
    fontSize: 12,
    color: theme.textSecondary,
    paddingHorizontal: 8,
  },
  loadingContainer: {
    alignItems: 'flex-start',
    marginVertical: 4,
  },
  loadingBubble: {
    backgroundColor: theme.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    borderBottomLeftRadius: 6,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.tertiary,
    marginHorizontal: 2,
    opacity: 0.7,
  },
  suggestionsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  suggestionsTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.textSecondary,
    marginBottom: 8,
  },
  suggestionChip: {
    backgroundColor: theme.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    marginRight: 8,
  },
  suggestionText: {
    fontSize: 12,
    color: theme.primary,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  textInput: {
    flex: 1,
    backgroundColor: theme.background,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
    maxHeight: 100,
    fontSize: 16,
    color: theme.primary,
  },
  sendButton: {
    backgroundColor: theme.primary,
    borderRadius: 20,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});