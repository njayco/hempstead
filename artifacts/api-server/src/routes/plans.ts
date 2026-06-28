import { Router, type IRouter } from "express";
import { ListPlansResponse } from "@workspace/api-zod";

const router: IRouter = Router();

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: 0,
    tagline: "Get listed in the community directory",
    features: [
      "Basic business listing",
      "Appears in directory search",
      "Receive customer reviews",
      "Community profile page",
    ],
    highlighted: false,
  },
  {
    id: "basic",
    name: "Basic",
    price: 25,
    tagline: "For small businesses getting started",
    features: [
      "Everything in Free",
      "Add photos and business hours",
      "Respond to customer reviews",
      "Customer intent insights",
      "Email support",
    ],
    highlighted: false,
  },
  {
    id: "professional",
    name: "Pro",
    price: 99,
    tagline: "For growing local businesses",
    features: [
      "Everything in Basic",
      "Featured placement in directory",
      "Full analytics dashboard",
      "Post job openings",
      "Priority support",
    ],
    highlighted: true,
  },
  {
    id: "premium",
    name: "Premium",
    price: 249,
    tagline: "Maximum visibility and reach",
    features: [
      "Everything in Pro",
      "Top featured placement",
      "Homepage spotlight",
      "Sponsor community rewards",
      "Dedicated account manager",
    ],
    highlighted: false,
  },
];

router.get("/plans", (_req, res) => {
  const data = ListPlansResponse.parse(PLANS);
  res.json(data);
});

export default router;
