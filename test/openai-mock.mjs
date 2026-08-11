import { createServer } from "node:http";

const recognition = {
  name: "測試收藏品",
  brand: "Museum Test",
  series: "Mobile Intake",
  modelNo: "TEST-001",
  year: 2026,
  description: "用於驗證手機相片辨識流程的測試收藏品。",
  tags: ["測試", "手機辨識"],
  uncertainFields: [],
  confidence: 0.95,
};

createServer((request, response) => {
  if (request.method !== "POST" || request.url !== "/v1/responses") {
    response.writeHead(404).end();
    return;
  }
  request.resume();
  request.on("end", () => {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify(recognition) }],
          },
        ],
      }),
    );
  });
}).listen(4111, "127.0.0.1");
