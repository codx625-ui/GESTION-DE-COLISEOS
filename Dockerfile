# Etapa 1: Instalación de dependencias
FROM node:22-alpine AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Etapa 2: Compilación de Next.js 16
FROM node:22-alpine AS compilacion
WORKDIR /app
ARG NEXT_PUBLIC_API_URL=http://localhost:5269/api
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=""
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=dependencias /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Etapa 3: Imagen final de ejecución
FROM node:22-alpine AS ejecucion
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV TZ=America/Lima

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=compilacion /app/public ./public
COPY --from=compilacion /app/.next ./.next
COPY --from=compilacion /app/node_modules ./node_modules
COPY --from=compilacion /app/package.json ./package.json

USER nextjs
EXPOSE 3000

CMD ["npm", "run", "start"]
