
const test = require("node:test");
const assert = require("node:assert/strict");

const { createKafkaService } = require("../src/kafka");

test("Kafka producer connects successfully", async () => {
    let connected = false;

    const mockProducer = {
        connect: async () => {
            connected = true;
        },
        send: async () => {},
        disconnect: async () => {}
    };

    const service = createKafkaService(mockProducer);

    await service.connectProducer();

    assert.equal(connected, true);
});

test("Kafka publishes a SessionRequested event", async () => {
    let publishedMessage;

    const mockProducer = {
        connect: async () => {},
        send: async (message) => {
            publishedMessage = message;
        },
        disconnect: async () => {}
    };

    const service = createKafkaService(mockProducer);

    await service.publishSessionRequested({
        studentId: "STU001",
        collegeId: "COL001"
    });

    assert.equal(publishedMessage.topic, "session-requested");

    const event = JSON.parse(
        publishedMessage.messages[0].value
    );

    assert.equal(event.eventType, "SessionRequested");
    assert.equal(event.studentId, "STU001");
    assert.equal(event.collegeId, "COL001");

    assert.ok(Date.parse(event.timestamp));
});

test("Kafka uses student ID as the message key", async () => {
    let publishedMessage;

    const mockProducer = {
        connect: async () => {},
        send: async (message) => {
            publishedMessage = message;
        },
        disconnect: async () => {}
    };

    const service = createKafkaService(mockProducer);

    await service.publishSessionRequested({
        studentId: "STU002",
        collegeId: "COL002"
    });

    assert.equal(
        publishedMessage.messages[0].key,
        "STU002"
    );
});

test("Kafka publishing errors are propagated", async () => {
    const mockProducer = {
        connect: async () => {},
        send: async () => {
            throw new Error("Kafka unavailable");
        },
        disconnect: async () => {}
    };

    const service = createKafkaService(mockProducer);

    await assert.rejects(
        service.publishSessionRequested({
            studentId: "STU003",
            collegeId: "COL003"
        }),
        /Kafka unavailable/
    );
});

test("Kafka producer disconnects successfully", async () => {
    let disconnected = false;

    const mockProducer = {
        connect: async () => {},
        send: async () => {},
        disconnect: async () => {
            disconnected = true;
        }
    };

    const service = createKafkaService(mockProducer);

    await service.disconnectProducer();

    assert.equal(disconnected, true);
});
