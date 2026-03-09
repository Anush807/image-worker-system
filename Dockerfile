# Use official nodejs image 
FROM node:20-slim

# Create app directory 
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --omit=dev

# Copy project files
COPY . .

# Expose API port
EXPOSE 3000

CMD ["node", "api/server.js"]