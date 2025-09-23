@echo off
echo Setting up AI Chatbot Backend...
echo.

echo Removing old virtual environment...
rmdir /s /q venv 2>nul

echo Creating new virtual environment...
py -m venv venv

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo Upgrading pip...
python -m pip install --upgrade pip

echo Installing dependencies...
pip install flask>=2.3.0 openai>=1.0.0 flask-cors>=4.0.0 python-dotenv>=1.0.0

echo.
echo Setup complete!
echo.
echo To run the server:
echo 1. venv\Scripts\activate.bat
echo 2. python app.py
echo.
pause