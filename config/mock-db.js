// MongoDB Mock Server - for development without actual MongoDB
// Usage: npm install --save-dev @mongomock/mongomock-server
// Or run this standalone server

const express = require('express');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

let mongoServer;

async function startMockMongoDB() {
    try {
        mongoServer = await MongoMemoryServer.create();
        const mongoUri = mongoServer.getUri();
        console.log('✅ In-Memory MongoDB started at:', mongoUri);
        return mongoUri;
    } catch (error) {
        console.error('❌ Failed to start in-memory MongoDB:', error);
        process.exit(1);
    }
}

async function connectDB(uri) {
    try {
        await mongoose.connect(uri);
        console.log('☁️ MongoDB Connected Successfully');
    } catch (error) {
        console.error('DB Connection Error:', error);
        process.exit(1);
    }
}

async function init() {
    const mongoUri = await startMockMongoDB();
    await connectDB(mongoUri);
}

module.exports = { init, mongoServer, connectDB, startMockMongoDB };