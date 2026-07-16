# Use the official Playwright base image (contains all browser libraries pre-installed)
FROM mcr.microsoft.com/playwright:v1.44.0-jammy

WORKDIR /app

# Copy the package files first to leverage Docker build cache
COPY package*.json ./
COPY frontend/package*.json ./frontend/

# Install dependencies for both the root and frontend subfolder
RUN npm install
RUN npm install --prefix frontend

# Copy the rest of the application files
COPY . .

# Tell Playwright to use the pre-installed browser binaries in the base image
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Build the Next.js production bundle
RUN npm run build --prefix frontend

# Next.js production port
EXPOSE 3000

# Start the persistent Node server
CMD ["npm", "run", "start", "--prefix", "frontend"]
