
import { useState } from 'react'
import { jsPDF } from 'jspdf'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, FileText, Layers, ChartNoAxesCombined,
  Settings, Search, Bell, Plus, ArrowUpRight,
  Sparkles, Clock, CheckCircle2, CircleHelp,
  MoreHorizontal, Zap, Menu, LoaderCircle, Download,
  MessageCircleQuestion, WandSparkles, Trash2
} from 'lucide-react'
import './App.css'

// Live backend URL
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

type SavedBrief = {
  id: number
  name: string
  date: string
  message: string
  result: string
}

type Question = {
  question: string
  category: string
}

function App() {
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)

  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<string[]>([])
  const [questionLoading, setQuestionLoading] = useState(false)
  const [improveLoading, setImproveLoading] = useState(false)

  const [savedBriefs, setSavedBriefs] = useState<SavedBrief[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem('briefready-projects') || '[]'
      ) as SavedBrief[]
    } catch {
      return []
    }
  })

  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState('')

  const persistBriefs = (items: SavedBrief[]) => {
    setSavedBriefs(items)
    localStorage.setItem('briefready-projects', JSON.stringify(items))
  }

  // Generate initial project brief
  const handleAnalyze = async () => {
    if (!message.trim()) {
      setStatus('Please enter a client message first.')
      return
    }

    setLoading(true)
    setStatus('Analyzing your client message with AI...')
    setResult('')
    setQuestions([])
    setAnswers([])

    try {
      const response = await fetch(
        `${API_URL}/api/analyze`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'AI analysis failed.')
      }

      if (!data.brief) {
        throw new Error('AI returned an empty brief.')
      }

      setResult(data.brief)
      setStatus('Your project brief has been generated successfully!')

    } catch (error) {
      console.error('BriefReady error:', error)

      setStatus(
        error instanceof Error
          ? error.message
          : 'Could not connect to the AI backend.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Generate follow-up questions
  const handleGenerateQuestions = async () => {
    if (!result.trim()) return

    setQuestionLoading(true)
    setStatus('AI is finding missing project requirements...')

    try {
      const response = await fetch(
        `${API_URL}/api/followup`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message,
            brief: result,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Could not generate questions.'
        )
      }

      setQuestions(data.questions || [])
      setAnswers((data.questions || []).map(() => ''))
      setStatus('Follow-up questions generated successfully!')

    } catch (error) {
      console.error('Question error:', error)

      setStatus(
        error instanceof Error
          ? error.message
          : 'Could not generate questions.'
      )
    } finally {
      setQuestionLoading(false)
    }
  }

  // Improve brief using answers
  const handleImproveBrief = async () => {
    const filledAnswers = questions
      .map((question, index) => ({
        question: question.question,
        category: question.category,
        answer: answers[index]?.trim() || 'Not provided'
      }))
      .filter(item => item.answer !== 'Not provided')

    if (filledAnswers.length === 0) {
      setStatus('Please answer at least one question first.')
      return
    }

    setImproveLoading(true)
    setStatus('AI is improving your project brief...')

    try {
      const response = await fetch(
        `${API_URL}/api/improve`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message,
            brief: result,
            answers: filledAnswers,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Could not improve the brief.'
        )
      }

      if (!data.brief) {
        throw new Error('AI returned an empty improved brief.')
      }

      setResult(data.brief)
      setQuestions([])
      setAnswers([])
      setEditing(false)

      setStatus(
        'Project brief successfully improved using your answers!'
      )

      document.getElementById('result')?.scrollIntoView({
        behavior: 'smooth'
      })

    } catch (error) {
      console.error('Improve error:', error)

      setStatus(
        error instanceof Error
          ? error.message
          : 'Could not improve the brief.'
      )
    } finally {
      setImproveLoading(false)
    }
  }

  // Save project
  const handleSaveProject = () => {
    if (!result.trim()) return

    const name =
      message.trim().split('\n')[0]
        .replace(/^Project:\s*/i, '')
        .slice(0, 55) || 'Untitled Project'

    const existingIndex = savedBriefs.findIndex(
      item => item.message === message
    )

    const saved: SavedBrief = {
      id: existingIndex >= 0
        ? savedBriefs[existingIndex].id
        : Date.now(),
      name,
      date: new Date().toLocaleString(),
      message,
      result,
    }

    const updated = existingIndex >= 0
      ? savedBriefs.map((item, index) =>
          index === existingIndex ? saved : item
        )
      : [saved, ...savedBriefs]

    persistBriefs(updated)
    setStatus('Project saved successfully!')
  }

  const handleStartEdit = () => {
    setEditText(result)
    setEditing(true)
  }

  const handleSaveEdit = () => {
    setResult(editText)
    setEditing(false)
    setStatus('Brief changes applied. Click Save Project to store them.')
  }

  const handleOpenProject = (project: SavedBrief) => {
    setMessage(project.message)
    setResult(project.result)
    setQuestions([])
    setAnswers([])
    setEditing(false)
    setStatus(`Opened "${project.name}"`)

    document.getElementById('generator')?.scrollIntoView({
      behavior: 'smooth'
    })
  }

  const handleDeleteProject = (id: number) => {
    persistBriefs(
      savedBriefs.filter(project => project.id !== id)
    )
    setStatus('Project deleted.')
  }

  // Download PDF
  const handleDownloadPdf = () => {
    if (!result) return

    const doc = new jsPDF()
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()

    const margin = 20
    const contentWidth = pageWidth - margin * 2
    let y = 25

    doc.setFillColor(255, 247, 239)
    doc.rect(0, 0, pageWidth, 48, 'F')

    doc.setTextColor(230, 112, 55)
    doc.setFontSize(22)
    doc.setFont('helvetica', 'bold')
    doc.text('BriefReady', margin, y)

    y += 11

    doc.setTextColor(50, 45, 40)
    doc.setFontSize(17)
    doc.text('Project Brief', margin, y)

    y += 18

    doc.setDrawColor(235, 220, 205)
    doc.line(margin, y, pageWidth - margin, y)

    y += 12

    const lines = result.split('\n')

    lines.forEach(line => {
      const cleanLine = line
        .replace(/\*\*/g, '')
        .replace(/\\/g, '')
        .trim()

      if (!cleanLine) {
        y += 4
        return
      }

      const isHeading = cleanLine.startsWith('#')

      const text = cleanLine
        .replace(/^#+\s*/, '')
        .replace(/^[-*]\s*/, '• ')

      doc.setFont(
        'helvetica',
        isHeading ? 'bold' : 'normal'
      )

      doc.setFontSize(isHeading ? 13 : 10)

      const wrappedLines = doc.splitTextToSize(
        text,
        contentWidth
      )

      const lineHeight = isHeading ? 8 : 6
      const requiredHeight = wrappedLines.length * lineHeight + 4

      if (y + requiredHeight > pageHeight - 22) {
        doc.addPage()
        y = 22
      }

      doc.setTextColor(
        isHeading ? 210 : 65,
        isHeading ? 105 : 60,
        isHeading ? 55 : 55
      )

      doc.text(wrappedLines, margin, y)
      y += requiredHeight
    })

    const totalPages = doc.getNumberOfPages()

    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i)

      doc.setDrawColor(235, 220, 205)
      doc.line(margin, pageHeight - 17, pageWidth - margin, pageHeight - 17)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(130, 125, 120)

      doc.text(
        `Generated by BriefReady | Page ${i} of ${totalPages}`,
        margin,
        pageHeight - 10
      )
    }

    doc.save('BriefReady-Project-Brief.pdf')
    setStatus('Your PDF has been downloaded successfully!')
  }

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(result)
      setStatus('Project brief copied successfully!')
    } catch {
      setStatus('Could not copy brief. Please try again.')
    }
  }

  const scrollToGenerator = () => {
    document.getElementById('generator')?.scrollIntoView({
      behavior: 'smooth'
    })
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Sparkles size={22} />
          </div>
          <span>Brief<span className="orange">Ready</span></span>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav>
          <a className="nav-item active">
            <LayoutDashboard size={19} /> Dashboard
          </a>
          <a className="nav-item">
            <FileText size={19} /> My Briefs
          </a>
          <a className="nav-item">
            <Layers size={19} /> Templates
          </a>
          <a className="nav-item">
            <ChartNoAxesCombined size={19} /> Analytics
          </a>
        </nav>

        <div className="sidebar-bottom">
          <a className="nav-item">
            <Settings size={19} /> Settings
          </a>

          <div className="upgrade">
            <div className="upgrade-icon">
              <Zap size={19} />
            </div>
            <h3>Ready for more?</h3>
            <p>Upgrade your workflow with AI.</p>
            <button>
              Explore Pro <ArrowUpRight size={15} />
            </button>
          </div>

          <div className="profile">
            <div className="avatar">S</div>
            <div>
              <strong>My Workspace</strong>
              <small>Free Plan</small>
            </div>
            <MoreHorizontal size={19} />
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="mobile-brand">
            <Menu /> BriefReady
          </div>

          <div className="breadcrumb">
            Workspace <span>/</span> Dashboard
          </div>

          <div className="top-actions">
            <div className="search">
              <Search size={17} />
              <input placeholder="Search anything..." />
            </div>

            <button className="notification">
              <Bell size={19} /><i />
            </button>

            <div className="avatar">S</div>
          </div>
        </header>

        <div className="content">
          <motion.div
            className="welcome"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div>
              <span className="eyebrow">
                <Sparkles size={14} /> YOUR AI WORKSPACE
              </span>

              <h1>Good morning, <span>Creator.</span></h1>

              <p>
                Turn your ideas into clear plans.
                Let's make something great today.
              </p>
            </div>

            <button className="new-button" onClick={scrollToGenerator}>
              <Plus size={18} /> New Brief
            </button>
          </motion.div>

          <motion.section
            className="hero-card"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
          >
            <div className="hero-copy">
              <span className="hero-tag">
                <Sparkles size={14} /> MEET YOUR AI ASSISTANT
              </span>

              <h2>
                From messy requests<br />
                to <span>perfect briefs.</span>
              </h2>

              <p>
                Drop in your client's message. Our AI finds what's
                missing and turns it into a professional project brief.
              </p>

              <button className="hero-button" onClick={scrollToGenerator}>
                Create your first brief <ArrowUpRight size={17} />
              </button>
            </div>

            <div className="hero-art">
              <div className="art-circle"></div>

              <div className="art-document">
                <div className="doc-top">
                  <Sparkles size={17} /> AI BRIEF
                </div>
                <div className="doc-line long"></div>
                <div className="doc-line"></div>
                <div className="doc-check">
                  <CheckCircle2 size={17} /> Requirements organized
                </div>
                <div className="doc-check">
                  <CheckCircle2 size={17} /> Project scope ready
                </div>
              </div>

              <div className="floating-spark">
                <Sparkles size={25} />
              </div>
            </div>
          </motion.section>

          <section className="stats">
            {[
              {
                label: 'Total Briefs',
                value: String(savedBriefs.length),
                icon: FileText,
                color: 'peach'
              },
              {
                label: 'Completed',
                value: String(savedBriefs.length),
                icon: CheckCircle2,
                color: 'mint'
              },
              {
                label: 'In Progress',
                value: '03',
                icon: Clock,
                color: 'yellow'
              },
              {
                label: 'Need Review',
                value: String(questions.length > 0 ? 1 : 0),
                icon: CircleHelp,
                color: 'lavender'
              },
            ].map((stat, i) => (
              <motion.div
                className="stat-card"
                key={stat.label}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
              >
                <div className={`stat-icon ${stat.color}`}>
                  <stat.icon size={20} />
                </div>
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
              </motion.div>
            ))}
          </section>

          <section className="generator" id="generator">
            <div className="section-heading">
              <div>
                <span className="eyebrow">LET'S GET STARTED</span>
                <h2>Create a new brief</h2>
              </div>

              <span className="ai-badge">
                <Sparkles size={14} /> AI POWERED
              </span>
            </div>

            <div className="input-card">
              <label>CLIENT MESSAGE</label>

              <textarea
                value={message}
                onChange={e => {
                  setMessage(e.target.value)
                  setStatus('')
                }}
                placeholder="Paste your client's message here..."
              />

              <div className="input-footer">
                <span>
                  Be as detailed as possible for better results.
                </span>

                <button
                  className="analyze-button"
                  onClick={handleAnalyze}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <LoaderCircle size={16} className="spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      Analyze with AI
                      <ArrowUpRight size={16} />
                    </>
                  )}
                </button>
              </div>

              {status && (
                <p
                  role="status"
                  style={{ marginTop: 12, color: '#7041b8' }}
                >
                  {status}
                </p>
              )}
            </div>

            {result && (
              <motion.div
                className="result-card"
                id="result"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">
                      <Sparkles size={14} /> AI GENERATED
                    </span>
                    <h2>Your project brief</h2>
                  </div>

                  <div style={{
                    display: 'flex',
                    gap: 10,
                    flexWrap: 'wrap'
                  }}>
                    <button
                      className="view-all"
                      onClick={handleStartEdit}
                    >
                      Edit brief
                    </button>

                    <button
                      className="view-all"
                      onClick={handleSaveProject}
                    >
                      <CheckCircle2 size={15} /> Save project
                    </button>

                    <button
                      className="view-all"
                      onClick={handleCopyBrief}
                    >
                      Copy brief
                    </button>

                    <button
                      className="view-all"
                      onClick={handleDownloadPdf}
                    >
                      <Download size={15} /> Download PDF
                    </button>
                  </div>
                </div>

                {editing ? (
                  <div>
                    <textarea
                      className="result-text"
                      style={{
                        width: '100%',
                        minHeight: 320,
                        whiteSpace: 'pre-wrap'
                      }}
                      value={editText}
                      onChange={e => setEditText(e.target.value)}
                    />

                    <div style={{
                      display: 'flex',
                      gap: 10,
                      marginTop: 12
                    }}>
                      <button
                        className="view-all"
                        onClick={handleSaveEdit}
                      >
                        Save changes
                      </button>

                      <button
                        className="view-all"
                        onClick={() => setEditing(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <pre className="result-text">{result}</pre>
                )}

                {!editing && (
                  <div style={{
                    marginTop: 24,
                    paddingTop: 22,
                    borderTop: '1px solid #eee2d8'
                  }}>
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">
                          <MessageCircleQuestion size={14} />
                          REQUIREMENTS CHECK
                        </span>
                        <h2>What's missing?</h2>
                        <p style={{ color: '#81766d', marginTop: 6 }}>
                          Let AI identify missing details before finalizing your project.
                        </p>
                      </div>

                      <button
                        className="view-all"
                        onClick={handleGenerateQuestions}
                        disabled={questionLoading || improveLoading}
                      >
                        {questionLoading ? (
                          <>
                            <LoaderCircle size={15} className="spin" />
                            Finding...
                          </>
                        ) : (
                          <>
                            <Sparkles size={15} />
                            Generate Questions
                          </>
                        )}
                      </button>
                    </div>

                    {questions.length > 0 && (
                      <div style={{
                        display: 'grid',
                        gap: 16,
                        marginTop: 20
                      }}>
                        {questions.map((item, index) => (
                          <div
                            key={`${index}-${item.question}`}
                            style={{
                              background: '#fffaf5',
                              border: '1px solid #eee2d8',
                              borderRadius: 12,
                              padding: 16
                            }}
                          >
                            <span style={{
                              fontSize: 12,
                              color: '#c87545',
                              fontWeight: 700
                            }}>
                              {item.category || 'REQUIREMENT'}
                            </span>

                            <p style={{
                              fontWeight: 600,
                              margin: '8px 0 12px'
                            }}>
                              {index + 1}. {item.question}
                            </p>

                            <textarea
                              value={answers[index] || ''}
                              onChange={e => {
                                const updated = [...answers]
                                updated[index] = e.target.value
                                setAnswers(updated)
                              }}
                              placeholder="Enter client's answer..."
                              rows={2}
                              style={{
                                width: '100%',
                                padding: 12,
                                border: '1px solid #e7d9cd',
                                borderRadius: 8,
                                resize: 'vertical',
                                font: 'inherit'
                              }}
                            />
                          </div>
                        ))}

                        <button
                          className="analyze-button"
                          onClick={handleImproveBrief}
                          disabled={improveLoading || questionLoading}
                        >
                          {improveLoading ? (
                            <>
                              <LoaderCircle size={16} className="spin" />
                              Improving Brief...
                            </>
                          ) : (
                            <>
                              <WandSparkles size={16} />
                              Improve Brief with AI
                              <ArrowUpRight size={16} />
                            </>
                          )}
                        </button>

                        <p style={{
                          color: '#81766d',
                          fontSize: 13
                        }}>
                          Only answered questions will be sent to AI.
                          Your original brief will be used as the starting point.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </section>

          <section className="recent">
            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR WORKSPACE</span>
                <h2>Recent briefs</h2>
              </div>
            </div>

            <div className="project-list">
              {savedBriefs.length === 0 ? (
                <p style={{ padding: 18, color: '#81766d' }}>
                  No saved projects yet. Generate a brief and click
                  "Save project".
                </p>
              ) : (
                savedBriefs.map((project, i) => (
                  <motion.div
                    className="project-row"
                    key={project.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <div className="project-icon">
                      <FileText size={20} />
                    </div>

                    <div
                      className="project-info"
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleOpenProject(project)}
                    >
                      <strong>{project.name}</strong>
                      <small>{project.date}</small>
                    </div>

                    <span className="status green">Saved</span>

                    <button
                      className="more"
                      title="Open project"
                      onClick={() => handleOpenProject(project)}
                    >
                      <MoreHorizontal size={20} />
                    </button>

                    <button
                      className="more"
                      title="Delete project"
                      onClick={() => handleDeleteProject(project.id)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </motion.div>
                ))
              )}
            </div>
          </section>

          <footer>
            Made with care by <strong>BriefReady</strong> ·
            Your ideas, beautifully organized.
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
