require("dotenv").config();
const request = require("supertest");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const prisma = require("../db/prisma");
let agent;
let saveRes;
const { app, server } = require("../app");

beforeAll(async () => {
  // Clear database
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();
  agent = request.agent(app);
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

describe("register a user ", () => {
  let saveRes = null;

  it("46. it creates the user entry", async () => {
    const newUser = {
      name: "John Deere",
      email: "jdeere@example.com",
      password: "Pa$$word20",
    };

    saveRes = await agent
      .post("/api/users/register")
      .set("X-Recaptcha-Test", process.env.RECAPTCHA_BYPASS)
      .send(newUser);

    expect(saveRes.status).toBe(201);
  });

  it("47. registration returns the expected name", () => {
    expect(saveRes.body.user.name).toBe("John Deere");
  });

  it("48. registration returns a csrfToken", () => {
    expect(saveRes.body.csrfToken).toBeDefined();
  });

  it("49. newly registered user can logon", async () => {
    saveRes = await agent.post("/api/users/logon").send({
      email: "jdeere@example.com",
      password: "Pa$$word20",
    });

    expect(saveRes.status).toBe(200);
  });

  it("50. logged in user can access tasks", async () => {
    const res = await agent.get("/api/tasks");

    expect(res.status).not.toBe(401);
  });

  it("51. user can logoff", async () => {
    const res = await agent
      .post("/api/users/logoff")
      .set("X-CSRF-TOKEN", saveRes.body.csrfToken);

    expect(res.status).toBe(200);
  });

  it("52. logged out user cannot access tasks", async () => {
    const res = await agent.get("/api/tasks");

    expect(res.status).toBe(401);
  });
});
