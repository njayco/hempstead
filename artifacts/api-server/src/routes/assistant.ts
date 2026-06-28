import { Router, type IRouter } from "express";
import { AskAssistantBody, AskAssistantResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/assistant", (req, res) => {
  const parsed = AskAssistantBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const question = parsed.data.message.trim();
  const data = AskAssistantResponse.parse({
    reply:
      `Thanks for asking about "${question}". The Hempstead.co AI assistant is coming soon! ` +
      "In the meantime, you can explore local businesses, upcoming events, community news, " +
      "and job opportunities right here in the app.",
    suggestions: [
      "What events are happening this weekend?",
      "Find restaurants near me",
      "Show me the latest village news",
      "How do I claim my business?",
    ],
  });
  res.json(data);
});

export default router;
