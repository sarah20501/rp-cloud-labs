FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev --prefer-offline

COPY src ./src
COPY public ./public

EXPOSE 3000

CMD ["npm", "start"]
