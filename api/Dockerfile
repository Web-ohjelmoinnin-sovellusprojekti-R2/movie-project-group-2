# Backend Dockerfile for Node.js Express API

# Use Node.js 24 as the base image
FROM node:24

# Install curl for health checks
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Set the working directory inside the container
WORKDIR /app

# Copy package manifests
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy the rest of the application code
COPY . .

# Expose port 3000 for Express API
EXPOSE 3000

# Start the Express server with hot reload
CMD ["npm", "run", "dev"]
