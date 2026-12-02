require("dotenv").config();
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const prisma = require("../db/prisma");
const httpMocks = require("node-mocks-http");
const EventEmitter = require("events").EventEmitter;
const waitForRouteHandlerCompletion = require("./waitForRouteHandlerCompletion");
const {
  index,
  show,
  create,
  update,
  deleteTask,
} = require("../controllers/taskController");

let user1 = null;
let user2 = null;
let saveRes = null;
let saveData = null;
let saveTaskId = null;

beforeAll(async () => {
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();
  user1 = await prisma.user.create({
    data: { name: "Bob", email: "bob@sample.com", hashedPassword: "nonsense" },
  });

  user2 = await prisma.user.create({
    data: {
      name: "Alice",
      email: "alice@sample.com",
      hashedPassword: "nonsense",
    },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("testing task creation", () => {
  it("14. cant create a task without a user id", async () => {
    const req = httpMocks.createRequest({
      method: "POST",
      body: { title: "first task" },
    });

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    expect.assertions(1);

    try {
      await waitForRouteHandlerCompletion(create, req, saveRes);
    } catch (e) {
      expect(e.name).toBe("TypeError");
    }
  });

  it("15. can't create a task with a bogus user id", async () => {
    const req = httpMocks.createRequest({
      method: "POST",
      body: { title: "first task" },
    });

    req.user = { id: -1 };

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    expect.assertions(1);

    try {
      await waitForRouteHandlerCompletion(create, req, saveRes);
    } catch (e) {
      expect(e.name).toBe("PrismaClientKnownRequestError");
    }
  });

  it("16. creates a task with a valid user id", async () => {
    const req = httpMocks.createRequest({
      method: "POST",
      body: { title: "first task" },
    });

    req.user = { id: user1.id };

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    await waitForRouteHandlerCompletion(create, req, saveRes);

    expect(saveRes.statusCode).toBe(201);
  });

  it("17. created task has the expected title", () => {
    saveData = saveRes._getJSONData();
    expect(saveData.title).toBe("first task");
  });

  it("18. created task has the correct isCompleted value", () => {
    expect(saveData.isCompleted).toBe(false);
  });

  it("19. created task does not expose userId", () => {
    saveTaskId = saveData.id;
    expect(saveData.userId).toBeUndefined();
  });

  describe("test getting created tasks", () => {
    it("20. cant get a list of tasks without a user id", async () => {
      const req = httpMocks.createRequest({
        method: "GET",
      });

      saveRes = httpMocks.createResponse({
        eventEmitter: EventEmitter,
      });

      expect.assertions(1);

      try {
        await waitForRouteHandlerCompletion(index, req, saveRes);
      } catch (e) {
        expect(e.name).toBe("TypeError");
      }
    });

    it("21. returns a 200 status with user1's id", async () => {
      const req = httpMocks.createRequest({
        method: "GET",
      });

      req.user = { id: user1.id };

      saveRes = httpMocks.createResponse({
        eventEmitter: EventEmitter,
      });

      await waitForRouteHandlerCompletion(index, req, saveRes);

      expect(saveRes.statusCode).toBe(200);
    });

    it("22. returned object has a tasks array of length 1", () => {
      saveData = saveRes._getJSONData();
      expect(saveData.tasks.length).toBe(1);
    });

    it("23. first task has the expected title", () => {
      expect(saveData.tasks[0].title).toBe("first task");
    });

    it("24. first task does not contain a userId", () => {
      expect(saveData.tasks[0].userId).toBeUndefined();
    });

    it("25. user2 receives a 404 when getting tasks", async () => {
      const req = httpMocks.createRequest({
        method: "GET",
      });

      req.user = { id: user2.id };

      saveRes = httpMocks.createResponse({
        eventEmitter: EventEmitter,
      });

      await waitForRouteHandlerCompletion(index, req, saveRes);

      expect(saveRes.statusCode).toBe(404);
    });

    it("26. user1 can retrieve the created task", async () => {
      const req = httpMocks.createRequest({
        method: "GET",
      });

      req.user = { id: user1.id };
      req.params = { id: saveTaskId.toString() };

      saveRes = httpMocks.createResponse({
        eventEmitter: EventEmitter,
      });

      await waitForRouteHandlerCompletion(show, req, saveRes);

      expect(saveRes.statusCode).toBe(200);
    });

    it("27. user2 cannot retrieve user1's task", async () => {
      const req = httpMocks.createRequest({
        method: "GET",
      });

      req.user = { id: user2.id };
      req.params = { id: saveTaskId.toString() };

      saveRes = httpMocks.createResponse({
        eventEmitter: EventEmitter,
      });

      await waitForRouteHandlerCompletion(show, req, saveRes);

      expect(saveRes.statusCode).toBe(404);
    });
  });
});

describe("testing the update and delete of tasks", () => {
  it("28. user1 can set the task to isCompleted true", async () => {
    const req = httpMocks.createRequest({
      method: "PATCH",
      body: { isCompleted: true },
    });

    req.user = { id: user1.id };
    req.params = { id: saveTaskId.toString() };

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    await waitForRouteHandlerCompletion(update, req, saveRes);

    expect(saveRes._getJSONData().isCompleted).toBe(true);
  });

  it("29. user2 cannot update user1's task", async () => {
    const req = httpMocks.createRequest({
      method: "PATCH",
      body: { isCompleted: false },
    });

    req.user = { id: user2.id };
    req.params = { id: saveTaskId.toString() };

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    await waitForRouteHandlerCompletion(update, req, saveRes);

    expect(saveRes.statusCode).toBe(404);
  });

  it("30. user2 cannot delete user1's task", async () => {
    const req = httpMocks.createRequest({
      method: "DELETE",
    });

    req.user = { id: user2.id };
    req.params = { id: saveTaskId.toString() };

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    await waitForRouteHandlerCompletion(deleteTask, req, saveRes);

    expect(saveRes.statusCode).toBe(404);
  });

  it("31. user1 can delete their task", async () => {
    const req = httpMocks.createRequest({
      method: "DELETE",
    });

    req.user = { id: user1.id };
    req.params = { id: saveTaskId.toString() };

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    await waitForRouteHandlerCompletion(deleteTask, req, saveRes);

    expect(saveRes.statusCode).toBe(200);
  });

  it("32. user1 receives a 404 after deleting the task", async () => {
    const req = httpMocks.createRequest({
      method: "GET",
    });

    req.user = { id: user1.id };

    saveRes = httpMocks.createResponse({
      eventEmitter: EventEmitter,
    });

    await waitForRouteHandlerCompletion(index, req, saveRes);

    expect(saveRes.statusCode).toBe(404);
  });
});
