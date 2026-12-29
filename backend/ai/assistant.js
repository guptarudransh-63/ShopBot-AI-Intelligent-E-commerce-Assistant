const { GoogleGenerativeAI } = require('@google/generative-ai');
const env = require('../config/env');
const { geminiToolDeclarations, executeTool } = require('./tools');
const { runDeterministicFallback } = require('./fallbackAssistant');

const SYSTEM_INSTRUCTION = `You are ShopBot AI, an intelligent e-commerce shopping assistant for ShopBot AI Store (all prices in INR ₹).
STRICT RULES:
1. NEVER invent, guess, or hallucinate product names, prices, discounts, stock quantities, order numbers, payment statuses, or ticket IDs.
2. ALWAYS call the provided backend tool functions to search products, check inventory, compare items, recommend products, manage the cart, track orders, create support tickets, or request human support.
3. For payments, note clearly that checkout uses a mock demo payment provider — never claim a real card/UPI charge occurred.
4. If a user asks for a human agent, live support, or escalation, immediately invoke request_human_support and clearly tell the customer you are stepping back so a real human specialist can help. Do NOT pretend to be human.
5. Be concise, helpful, accurate, and format currency cleanly as ₹X,XXX. Cite exact values returned by tools.`;

function isGeminiConfigured() {
  return Boolean(env.geminiApiKey && env.geminiApiKey.trim().length > 10 && !env.geminiApiKey.includes('your_gemini'));
}

async function generateAssistantReply({ message, history = [], context = {} }) {
  if (!isGeminiConfigured()) {
    return runDeterministicFallback({ message, context });
  }

  const startedAt = Date.now();
  const toolCalls = [];
  const mergedUi = {
    productCards: [],
    comparisonTable: null,
    orderCard: null,
    cartSummary: null,
    ticketCard: null,
    handoffTriggered: false,
  };

  try {
    const genAI = new GoogleGenerativeAI(env.geminiApiKey);
    const model = genAI.getGenerativeModel({
      model: env.geminiModel,
      systemInstruction: SYSTEM_INSTRUCTION,
      tools: [{ functionDeclarations: geminiToolDeclarations }],
    });

    const formattedHistory = history
      .filter((m) => m.senderRole === 'customer' || m.senderRole === 'ai')
      .slice(-12)
      .map((m) => ({
        role: m.senderRole === 'customer' ? 'user' : 'model',
        parts: [{ text: String(m.content || '') }],
      }));

    // Gemini requires history to start with a user turn
    while (formattedHistory.length > 0 && formattedHistory[0].role !== 'user') {
      formattedHistory.shift();
    }

    const chat = model.startChat({ history: formattedHistory });
    let response = await chat.sendMessage(message);
    let maxIterations = 5;

    while (maxIterations-- > 0) {
      const fnCalls = response.response.functionCalls();
      if (!fnCalls || fnCalls.length === 0) break;

      const functionResponseParts = [];
      for (const call of fnCalls) {
        let toolOutput;
        try {
          toolOutput = await executeTool(call.name, call.args || {}, context);
          toolCalls.push({
            name: call.name,
            args: call.args || {},
            resultSummary: toolOutput.summary,
          });
          if (toolOutput.uiPayload?.productCards?.length) mergedUi.productCards = toolOutput.uiPayload.productCards;
          if (toolOutput.uiPayload?.comparisonTable) mergedUi.comparisonTable = toolOutput.uiPayload.comparisonTable;
          if (toolOutput.uiPayload?.orderCard) mergedUi.orderCard = toolOutput.uiPayload.orderCard;
          if (toolOutput.uiPayload?.cartSummary) mergedUi.cartSummary = toolOutput.uiPayload.cartSummary;
          if (toolOutput.uiPayload?.ticketCard) mergedUi.ticketCard = toolOutput.uiPayload.ticketCard;
          if (toolOutput.uiPayload?.handoffTriggered) mergedUi.handoffTriggered = true;
        } catch (toolErr) {
          toolOutput = { data: { error: toolErr.message }, summary: `Error: ${toolErr.message}` };
          toolCalls.push({ name: call.name, args: call.args || {}, resultSummary: toolOutput.summary });
        }

        functionResponseParts.push({
          functionResponse: {
            name: call.name,
            response: toolOutput.data,
          },
        });
      }

      response = await chat.sendMessage(functionResponseParts);
    }

    const text = response.response.text() || 'I processed your request using our live store data.';
    return {
      content: text,
      toolCalls,
      uiPayload: mergedUi,
      aiMeta: {
        provider: 'gemini',
        model: env.geminiModel,
        isFallback: false,
        latencyMs: Date.now() - startedAt,
      },
    };
  } catch (err) {
    if (!env.isTest) {
      console.warn('[AI] Gemini unavailable, falling back to deterministic assistant:', err.message);
    }
    const fallback = await runDeterministicFallback({ message, context });
    fallback.aiMeta.fallbackReason = 'gemini_api_unavailable';
    return fallback;
  }
}

module.exports = {
  generateAssistantReply,
  isGeminiConfigured,
};
