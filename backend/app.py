"""
AI Chatbot Backend Server - Updated for modern Python
Connects to LM Studio and provides API endpoints for the frontend
"""

from flask import Flask, request, jsonify, Response
from flask_cors import CORS
import openai
import json
import os
from datetime import datetime
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize Flask application
app = Flask(__name__)
CORS(app)

# Configuration
LM_STUDIO_BASE_URL = os.getenv('LM_STUDIO_BASE_URL', 'http://localhost:1234/v1')
SERVER_PORT = int(os.getenv('SERVER_PORT', 5000))

# Initialize OpenAI client for LM Studio
try:
    client = openai.OpenAI(
        base_url=LM_STUDIO_BASE_URL,
        api_key="not-needed",
    )
    logger.info("✅ LM Studio client initialized successfully")
except Exception as e:
    logger.error(f"❌ Failed to initialize LM Studio client: {e}")
    client = None

# Global conversation history
conversation_history = [
    {
        "role": "system", 
        "content": "You are a helpful, friendly, and intelligent AI assistant."
    }
]

@app.route('/')
def home():
    """Root endpoint with API information"""
    return jsonify({
        "message": "🤖 AI Chatbot Backend Server",
        "status": "running",
        "version": "1.0.0",
        "endpoints": {
            "health": "GET /health",
            "chat": "POST /chat",
            "status": "GET /status",
            "reset_conversation": "POST /conversation/reset",
            "get_conversation": "GET /conversation"
        },
        "documentation": "Check the GitHub repository for usage instructions"
    })

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        "status": "healthy", 
        "timestamp": datetime.now().isoformat(),
        "service": "AI Chatbot Backend"
    })

@app.route('/chat', methods=['POST'])
def chat():
    global conversation_history
    
    if not client:
        return jsonify({"error": "LM Studio client not initialized"}), 500
    
    try:
        if not request.json or 'message' not in request.json:
            return jsonify({"error": "Missing 'message' in request body"}), 400
        
        user_message = request.json['message'].strip()
        if not user_message:
            return jsonify({"error": "Message cannot be empty"}), 400
        
        logger.info(f"📨 Received message: {user_message[:50]}...")
        
        conversation_history.append({"role": "user", "content": user_message})
        
        def generate_stream():
            collected_messages = []
            
            try:
                stream = client.chat.completions.create(
                    model="local-model",
                    messages=conversation_history,
                    temperature=0.7,
                    max_tokens=500,
                    stream=True,
                )
                
                for chunk in stream:
                    if (chunk.choices[0].delta.content is not None):
                        chunk_content = chunk.choices[0].delta.content
                        collected_messages.append(chunk_content)
                        yield f"data: {json.dumps({'chunk': chunk_content})}\n\n"
                
                full_assistant_message = ''.join(collected_messages)
                conversation_history.append({
                    "role": "assistant", 
                    "content": full_assistant_message
                })
                
                logger.info(f"✅ Response generated: {len(full_assistant_message)} characters")
                yield f"data: {json.dumps({'complete': True})}\n\n"
                
            except Exception as e:
                logger.error(f"Error during streaming: {e}")
                yield f"data: {json.dumps({'error': str(e)})}\n\n"
        
        return Response(generate_stream(), mimetype='text/event-stream')
        
    except Exception as e:
        logger.error(f"Error in /chat endpoint: {e}")
        return jsonify({"error": "Internal server error"}), 500

@app.route('/conversation', methods=['GET'])
def get_conversation():
    """Get the current conversation history (excluding system prompt)"""
    try:
        user_messages = [msg for msg in conversation_history if msg['role'] != 'system']
        return jsonify({
            "conversation": user_messages,
            "total_messages": len(user_messages)
        })
    except Exception as e:
        logger.error(f"Error getting conversation: {e}")
        return jsonify({"error": "Failed to retrieve conversation"}), 500

@app.route('/conversation/reset', methods=['POST'])
def reset_conversation():
    global conversation_history
    try:
        conversation_history = [
            {"role": "system", "content": "You are a helpful, friendly, and intelligent AI assistant."}
        ]
        logger.info("🔄 Conversation history reset")
        return jsonify({"status": "success", "message": "Conversation reset successfully"})
    except Exception as e:
        logger.error(f"Error resetting conversation: {e}")
        return jsonify({"error": "Failed to reset conversation"}), 500

@app.route('/status', methods=['GET'])
def get_status():
    lm_studio_status = "connected" if client else "disconnected"
    
    return jsonify({
        "server_status": "running",
        "lm_studio_status": lm_studio_status,
        "conversation_length": len(conversation_history) - 1,
        "timestamp": datetime.now().isoformat()
    })

if __name__ == '__main__':
    logger.info(f"🚀 Starting AI Chatbot backend server on port {SERVER_PORT}")
    app.run(host='0.0.0.0', port=SERVER_PORT, debug=True)