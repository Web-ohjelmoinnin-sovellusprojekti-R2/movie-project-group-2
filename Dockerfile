# Frontend Dockerfile for React/Vite application

# Use Node.js 24 as the base image
FROM node:24

# Set the working directory inside the container
WORKDIR /app

# Copy root package manifests
# Copy root and API dependency manifests; root postinstall runs npm --prefix api ci
COPY package*.json ./
COPY api/package*.json ./api/

# Install dependencies
RUN npm ci --ignore-scripts

# Copy the rest of the application code (including api/)
COPY . .

# Expose port 5173 for Vite development server
EXPOSE 5173

# Start the Vite development server
CMD ["npm", "run", "dev"]