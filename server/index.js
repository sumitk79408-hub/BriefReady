
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { GoogleGenAI } from '@google/genai'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

// Middleware
app.use(cors())
app.use(express.json({ limit: '100kb' }))

// Check API key
if (!process.env.GEMINI_API_KEY) {
  console.error('ERROR: Gemini API key missing in server/.env')
  process.exit(1)
}

// Gemini AI
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
})

const MODEL = 'gemini-3.5-flash-lite'

// Home route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'BriefReady AI backend is running!'
  })
})

// Generate project brief
app.post('/api/analyze', async (req, res) => {
  try {
    const { message } = req.body

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a client message.'
      })
    }

    if (message.length > 10000) {
      return res.status(400).json({
        success: false,
        error: 'Message is too long.'
      })
    }

    const prompt = `
You are BriefReady, a professional project requirements analyst.

Analyze the client message and create a detailed professional project brief.

Include these sections:

1. Project Overview
2. Confirmed Requirements
3. Deliverables
4. Suggested Timeline
5. Budget
6. Missing Information
7. Questions to Ask the Client
8. Risks and Assumptions
9. Recommended Next Steps

Rules:
- Never invent facts, budgets or deadlines.
- Separate confirmed facts from assumptions.
- Mark missing information as Not specified.
- Use professional and clear language.
- Make the brief detailed and practical.

CLIENT MESSAGE:
${message}
`

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt
    })

    const brief = response.text || ''

    if (!brief.trim()) {
      throw new Error('AI returned an empty response.')
    }

    res.json({
      success: true,
      brief
    })

  } catch (error) {
    console.error('AI Analysis Error:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'AI analysis failed.'
    })
  }
})

// Generate follow-up questions
app.post('/api/followup', async (req, res) => {
  try {
    const { message, brief } = req.body

    if (
      typeof message !== 'string' ||
      typeof brief !== 'string' ||
      !message.trim() ||
      !brief.trim()
    ) {
      return res.status(400).json({
        success: false,
        error: 'Client message and project brief are required.'
      })
    }

    const prompt = `
You are BriefReady, a professional project requirements analyst.

Analyze the original client message and existing project brief.

Generate 5 to 8 important questions about missing information.

Rules:
- Do not repeat questions already answered.
- Focus on features, users, design, integrations,
  technology, security and project scope.
- Ask simple and specific questions.
- Return ONLY valid JSON.
- Do not use Markdown code fences.

Required JSON format:
{
  "questions": [
    {
      "question": "Which payment methods should be supported?",
      "category": "Payments"
    }
  ]
}

CLIENT MESSAGE:
${message}

EXISTING BRIEF:
${brief}
`

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt
    })

    const raw = (response.text || '').trim()

    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '')

    const parsed = JSON.parse(cleaned)

    if (!Array.isArray(parsed.questions)) {
      throw new Error('Invalid question response from AI.')
    }

    res.json({
      success: true,
      questions: parsed.questions.slice(0, 8)
    })

  } catch (error) {
    console.error('Follow-up Error:', error)

    res.status(500).json({
      success: false,
      error: error.message || 'Could not generate follow-up questions.'
    })
  }
})

// Improve project brief
app.post('/api/improve', async (req, res) => {
  try {
    const { message, brief, answers } = req.body

    if (
      typeof message !== 'string' ||
      typeof brief !== 'string' ||
      !Array.isArray(answers) ||
      !message.trim() ||
      !brief.trim()
    ) {
      return res.status(400).json({
        success: false,
        error: 'Message, brief and answers are required.'
      })
    }

    const prompt = `
You are BriefReady, an expert project requirements analyst.

Improve the existing project brief using the client's answers.

Rules:
- Preserve all confirmed original information.
- Incorporate new answers accurately.
- Never invent facts, budgets or deadlines.
- Clearly identify assumptions.
- Update missing information.
- Keep the document professional and detailed.
- Return the complete improved brief.

Include:
1. Project Overview
2. Confirmed Requirements
3. Deliverables
4. Suggested Timeline
5. Budget
6. Missing Information
7. Risks and Assumptions
8. Recommended Next Steps

ORIGINAL CLIENT MESSAGE:
${message}

EXISTING PROJECT BRIEF:
${brief}

CLIENT ANSWERS:
${JSON.stringify(answers, null, 2)}
`

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt
    })

    const improvedBrief = response.text || ''

    if (!improvedBrief.trim()) {
      throw new Error('AI returned an empty response.')
    }

    res.json({
      success: true,
      brief: improvedBrief
    })

  } catch (error) {
    console.error('Improve Brief Error:', error)

    res.status(500).json({
      success: false,
      error: error.message || 'Could not improve the project brief.'
    })
  }
})

// Start server
app.listen(PORT, () => {
  console.log(`BriefReady backend running at http://localhost:${PORT}`)
})
