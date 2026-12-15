# সার্ভারসহ ওয়েব অ্যাপ চালানোর জন্য (Render, Railway, Fly.io, নিজের VPS ইত্যাদিতে চলবে)
FROM node:22-slim
WORKDIR /app
COPY package.json bun.lock* ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
# অ্যাকাউন্ট ও হিসাব এই ফোল্ডারে জমা হয় — হোস্টিংয়ে স্থায়ী ডিস্ক (volume) লাগিয়ে দিন
VOLUME ["/app/.data"]
CMD ["npx", "tsx", "server.ts"]
