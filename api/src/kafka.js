const { Kafka } = require("kafkajs");

const kafka = new Kafka({
    clientId: "tool-session-service",
    brokers: [process.env.KAFKA_BROKER || "kafka:9092"]
});

const producer = kafka.producer();

const connectProducer = async () => {
    try {
        await producer.connect();
        console.log("Kafka Producer connected successfully");
    } catch (error) {
        console.error("Kafka Producer connection failed:", error);
        throw error;
    }
};

const publishSessionRequested = async (sessionData) => {
    await producer.send({
        topic: "session-requested",
        messages: [
            {
                key: String(sessionData.studentId),
                value: JSON.stringify({
                    eventType: "SessionRequested",
                    studentId: sessionData.studentId,
                    collegeId: sessionData.collegeId,
                    timestamp: new Date().toISOString()
                })
            }
        ]
    });

    console.log("SessionRequested event published successfully");
};

const disconnectProducer = async () => {
    await producer.disconnect();
};

module.exports = {
    connectProducer,
    publishSessionRequested,
    disconnectProducer
};
