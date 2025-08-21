require('dotenv').config();
const { Kafka, logLevel } = require('kafkajs');

const brokers = (process.env.KAFKA_BOOTSTRAP_SERVERS || 'localhost:9092').split(',');
const clientId = process.env.KAFKA_CLIENT_ID || 'simple-auth-service';
const topic = process.env.KAFKA_TOPIC || 'hospital-events';

const kafka = new Kafka({
  clientId,
  brokers,
  logLevel: logLevel.INFO,
  connectionTimeout: 10000,
  authenticationTimeout: 10000,
  reauthenticationThreshold: 10000,
  requestTimeout: 30000,
  retry: {
    initialRetryTime: 1000,
    retries: 10,
    maxRetryTime: 30000,
    factor: 2,
    multiplier: 2,
    restartOnFailure: async (error) => {
      console.error('Kafka connection failed, restarting...', error.message);
      return true;
    }
  }
});

const producer = kafka.producer({ 
  allowAutoTopicCreation: true,
  maxInFlightRequests: 1,
  idempotent: false,
  transactionTimeout: 30000,
  retry: {
    initialRetryTime: 1000,
    retries: 5,
    maxRetryTime: 10000
  }
});

let isConnected = false;

async function connectKafka() {
  const maxRetries = 10;
  let retryCount = 0;
  
  while (retryCount < maxRetries) {
    try {
      console.log(`Attempting to connect to Kafka (${retryCount + 1}/${maxRetries})...`);
      console.log(`Brokers: ${brokers.join(', ')}`);
      
      await producer.connect();
      isConnected = true;
      console.log(`Kafka Producer connected successfully!`);
      console.log(`Publishing events to topic: ${topic}`);
      return;
    } catch (error) {
      retryCount++;
      console.error(`Kafka connection failed (attempt ${retryCount}/${maxRetries}):`, error.message);
      
      if (retryCount >= maxRetries) {
        console.error('Max retry attempts reached. Kafka connection failed permanently.');
        isConnected = false;
        return;
      }
      
      const delay = Math.min(1000 * Math.pow(2, retryCount), 30000);
      console.log(`Retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

async function disconnectKafka() {
  try {
    if (isConnected) {
      await producer.disconnect();
      isConnected = false;
      console.log('Kafka Producer disconnected');
    }
  } catch (error) {
    console.error('Kafka disconnect error:', error.message);
  }
}

async function sendLog(event) {
  if (!isConnected) {
    console.warn('Kafka not connected, skipping log:', event.eventType || 'UNKNOWN');
    return;
  }

  try {
    let message;
    
    // Kiểm tra nếu event là instance của HospitalEvent
    if (event && typeof event.toKafkaMessage === 'function') {
      message = event.toKafkaMessage();
    } else {
      // Fallback cho event object thông thường
      message = {
        key: event.userId || event.eventType || 'unknown',
        value: JSON.stringify(event),
        timestamp: Date.now(),
        headers: {
          'source-service': event.sourceService || 'simple-auth',
          'event-type': event.eventType || 'UNKNOWN',
          'trace-id': event.traceId || '',
          'correlation-id': event.correlationId || '',
          'content-type': 'application/json'
        }
      };
    }

    await producer.send({
      topic,
      messages: [message]
    });

    console.log(`Event sent to Kafka: ${event.eventType} - ${event.status || 'UNKNOWN'}`);
  } catch (err) {
    console.error('Kafka send error:', err.message);
    
    // Store failed events in memory for retry (optional)
    // You can implement a more sophisticated retry mechanism here
    setTimeout(() => sendLog(event), 5000);
  }
}

// Health check function
async function isKafkaHealthy() {
  return isConnected;
}

module.exports = {
  producer,
  connectKafka,
  disconnectKafka,
  sendLog,
  isKafkaHealthy,
  topic
};