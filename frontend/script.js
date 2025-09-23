// Frontend JavaScript for AI Chatbot
class AIChatbot {
    constructor() {
        this.backendUrl = 'http://localhost:5000';
        this.isGenerating = false;
        this.showThoughts = false; // Default: hide thoughts
        this.init();
    }

    init() {
        this.bindEvents();
        this.checkBackendStatus();
        this.loadConversation();
        this.createThoughtsToggle(); // Create thoughts toggle button
    }

    createThoughtsToggle() {
        // Create and insert thoughts toggle button
        const headerControls = document.querySelector('.header-content');
        const toggleHtml = `
            <div class="thoughts-toggle">
                <label class="toggle-label">
                    <input type="checkbox" id="thoughts-toggle" ${this.showThoughts ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                    <span class="toggle-text">Show Thoughts</span>
                </label>
            </div>
        `;
        headerControls.insertAdjacentHTML('beforeend', toggleHtml);
        
        // Add event listener
        document.getElementById('thoughts-toggle').addEventListener('change', (e) => {
            this.showThoughts = e.target.checked;
            this.saveSettings();
        });
    }

    saveSettings() {
        localStorage.setItem('chatbotSettings', JSON.stringify({
            showThoughts: this.showThoughts
        }));
    }

    loadSettings() {
        const settings = localStorage.getItem('chatbotSettings');
        if (settings) {
            const parsed = JSON.parse(settings);
            this.showThoughts = parsed.showThoughts || false;
        }
    }

    bindEvents() {
        // Send button click
        document.getElementById('send-button').addEventListener('click', () => this.sendMessage());
        
        // Enter key handling
        document.getElementById('message-input').addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Reset chat button
        document.getElementById('reset-chat').addEventListener('click', () => this.resetConversation());

        // Auto-resize textarea
        document.getElementById('message-input').addEventListener('input', this.autoResizeTextarea);

        // Load settings
        this.loadSettings();
    }

    autoResizeTextarea() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 120) + 'px';
    }

    async checkBackendStatus() {
        try {
            const response = await fetch(`${this.backendUrl}/health`);
            if (response.ok) {
                this.updateStatus('connected', 'Backend Connected');
            } else {
                this.updateStatus('error', 'Backend Error');
            }
        } catch (error) {
            this.updateStatus('error', 'Backend Unreachable');
            console.error('Backend connection failed:', error);
        }
    }

    updateStatus(status, message) {
        const dot = document.getElementById('status-dot');
        const text = document.getElementById('status-text');
        
        dot.className = 'status-dot';
        dot.classList.add(status);
        text.textContent = message;
    }

    async sendMessage() {
        if (this.isGenerating) return;
        
        const input = document.getElementById('message-input');
        const message = input.value.trim();
        
        if (!message) return;

        this.isGenerating = true;
        this.setLoading(true);
        this.addMessage('user', message);
        input.value = '';
        this.autoResizeTextarea.call(input);

        try {
            await this.streamResponse(message);
        } catch (error) {
            console.error('Error sending message:', error);
            this.addMessage('assistant', 'Sorry, I encountered an error. Please check if LM Studio is running.');
        } finally {
            this.isGenerating = false;
            this.setLoading(false);
        }
    }

    async streamResponse(message) {
        const response = await fetch(`${this.backendUrl}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let assistantMessageId = this.addMessage('assistant', '', true);
        let fullMessage = '';
        let currentThoughts = '';
        let inThoughts = false;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split('\n');

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const data = JSON.parse(line.slice(6));
                        
                        if (data.chunk) {
                            // Check for thinking patterns (common in reasoning models)
                            const chunkText = data.chunk;
                            fullMessage += chunkText;

                            // Simple pattern detection for thoughts (you can customize this)
                            if (chunkText.includes('think') || chunkText.includes('reason') || 
                                chunkText.includes('step') || chunkText.includes('logic')) {
                                currentThoughts += chunkText;
                                inThoughts = true;
                            } else {
                                inThoughts = false;
                            }

                            // Only show non-thought content if thoughts are hidden
                            let displayContent = fullMessage;
                            if (!this.showThoughts && currentThoughts) {
                                displayContent = fullMessage.replace(currentThoughts, '');
                                // If we have thoughts but they're hidden, show a placeholder
                                if (displayContent.trim() === '' && fullMessage.includes(currentThoughts)) {
                                    displayContent = "🤔 [Thinking...]";
                                }
                            }

                            this.updateMessage(assistantMessageId, displayContent);
                        } else if (data.complete) {
                            // Final cleanup: remove thinking placeholder if we have real content
                            let finalContent = fullMessage;
                            if (!this.showThoughts && currentThoughts && finalContent.replace(currentThoughts, '').trim() !== '') {
                                finalContent = finalContent.replace(currentThoughts, '');
                            }
                            
                            this.updateMessage(assistantMessageId, finalContent);
                            this.finalizeMessage(assistantMessageId);
                            return;
                        } else if (data.error) {
                            throw new Error(data.error);
                        }
                    } catch (e) {
                        // Skip invalid JSON lines
                    }
                }
            }
        }
    }

    addMessage(role, content, isStreaming = false) {
        const messagesContainer = document.getElementById('chat-messages');
        
        // Remove welcome message if it's the first real message
        if (messagesContainer.querySelector('.welcome-message')) {
            messagesContainer.innerHTML = '';
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;
        messageDiv.id = role === 'assistant' && isStreaming ? 'streaming-message' : `msg-${Date.now()}`;

        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';

        if (role === 'assistant') {
            const messageHeader = document.createElement('div');
            messageHeader.className = 'message-header';
            messageHeader.innerHTML = '<i class="fas fa-robot"></i> AI Assistant';
            messageContent.appendChild(messageHeader);
        }

        const contentDiv = document.createElement('div');
        if (isStreaming) {
            contentDiv.className = 'typing-indicator';
            contentDiv.innerHTML = `
                <span>AI is thinking</span>
                <div class="typing-dots">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            `;
        } else {
            contentDiv.textContent = content;
        }

        messageContent.appendChild(contentDiv);
        messageDiv.appendChild(messageContent);
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;

        return messageDiv.id;
    }

    updateMessage(messageId, content) {
        const messageDiv = document.getElementById(messageId);
        if (!messageDiv) return;

        const contentDiv = messageDiv.querySelector('.message-content > div:last-child');
        if (contentDiv.classList.contains('typing-indicator')) {
            contentDiv.className = '';
            contentDiv.innerHTML = '';
        }

        // Create formatted content
        const formattedContent = this.formatMessage(content);
        contentDiv.innerHTML = formattedContent;
        
        // Scroll to bottom
        document.getElementById('chat-messages').scrollTop = document.getElementById('chat-messages').scrollHeight;
    }

    formatMessage(content) {
        return content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');
    }

    finalizeMessage(messageId) {
        const messageDiv = document.getElementById(messageId);
        if (messageDiv) {
            messageDiv.id = `msg-${Date.now()}`;
        }
    }

    setLoading(isLoading) {
        const sendButton = document.getElementById('send-button');
        const input = document.getElementById('message-input');
        const loadingElement = document.getElementById('loading');
        
        sendButton.disabled = isLoading;
        input.disabled = isLoading;
        
        if (isLoading) {
            sendButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            // Only show loading spinner when actually loading
            loadingElement.style.display = 'flex';
        } else {
            sendButton.innerHTML = '<i class="fas fa-paper-plane"></i>';
            input.focus();
            // Hide loading spinner when done
            loadingElement.style.display = 'none';
        }
    }

    async resetConversation() {
        if (this.isGenerating) return;

        try {
            await fetch(`${this.backendUrl}/conversation/reset`, {
                method: 'POST'
            });
            
            const messagesContainer = document.getElementById('chat-messages');
            messagesContainer.innerHTML = `
                <div class="welcome-message">
                    <div class="welcome-icon">🚀</div>
                    <h3>Welcome to AI Chatbot</h3>
                    <p>Powered by LM Studio and DeepSeek R1 Model</p>
                    <p>Start by sending a message below!</p>
                </div>
            `;
        } catch (error) {
            console.error('Error resetting conversation:', error);
        }
    }

    async loadConversation() {
        try {
            const response = await fetch(`${this.backendUrl}/conversation`);
            const data = await response.json();
            
            if (data.conversation && data.conversation.length > 0) {
                document.getElementById('chat-messages').innerHTML = '';
                data.conversation.forEach(msg => {
                    this.addMessage(msg.role, msg.content);
                });
            }
        } catch (error) {
            console.error('Error loading conversation:', error);
        }
    }
}

// Initialize the chatbot when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new AIChatbot();
});

// Remove the constant loading spinner - it will only show during actual loading
window.addEventListener('error', (event) => {
    console.error('Uncaught error:', event.error);
});