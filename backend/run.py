#!/usr/bin/env python3
"""
Alternative startup script for the AI Chatbot backend
Use: python run.py
"""

import os
import sys
from app import app

if __name__ == '__main__':
    # Add the backend directory to the Python path
    sys.path.append(os.path.dirname(os.path.abspath(__file__)))
    
    port = int(os.getenv('SERVER_PORT', 5000))
    debug = os.getenv('FLASK_DEBUG', 'False').lower() == 'true'
    
    print(f"🚀 Starting AI Chatbot Backend...")
    print(f"📍 Port: {port}")
    print(f"🔧 Debug mode: {debug}")
    print(f"🔗 LM Studio URL: {os.getenv('LM_STUDIO_BASE_URL', 'http://localhost:1234/v1')}")
    print("Press Ctrl+C to stop the server")
    
    app.run(host='0.0.0.0', port=port, debug=debug)