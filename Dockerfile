FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY public ./public
ENV MQTT_EMBEDDED=0
ENV MQTT_URL=mqtt://mosquitto:1883
ENV PORT=8080
EXPOSE 8080
CMD ["node", "src/server.js"]
