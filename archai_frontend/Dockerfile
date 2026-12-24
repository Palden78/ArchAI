# Base image for all stages
FROM node:18-alpine AS base

# Install build dependencies
FROM base AS install-deps
RUN apk add --no-cache \
    libc6-compat \
    git

# Setup pnpm environment and change workdir to /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g pnpm@10
WORKDIR /app
# Copy dependency files and install packages
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --no-frozen-lockfile

# Build the application
FROM base AS build-stage
RUN npm install -g pnpm@10

WORKDIR /app
ARG NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}

# Copy installed dependencies from previous stage
COPY --from=install-deps /app/node_modules ./node_modules
# Copy all source files
COPY . .
# Execute the build process
RUN pnpm build


# Create the production runtime environment
FROM base AS production-stage
WORKDIR /app
# Set environment to production mode
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}
# Create non-root user for enhanced security
RUN addgroup --system nodejs && \
    adduser --system --ingroup nodejs nextjs
# Prepare directories with correct permissions
RUN mkdir -p /app/.next && \
    chown -R nextjs:nodejs /app


# Copy built application files from build stage
COPY --from=build-stage --chown=nextjs:nodejs /app/.next/standalone ./ 
COPY --from=build-stage --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build-stage --chown=nextjs:nodejs /app/public ./public

# Switch to non-root user
USER nextjs

# Configure networking
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Define health check
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \
    CMD ["wget", "--quiet", "--spider", "http://127.0.0.1:3000/"]

# Launch the application
CMD ["node", "server.js"]
