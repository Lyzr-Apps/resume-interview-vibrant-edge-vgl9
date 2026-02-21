'use client'

import React, { useState, useEffect, useRef } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { cn } from '@/lib/utils'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { FiUpload, FiFile, FiCheck, FiX, FiChevronRight, FiSend, FiRefreshCw } from 'react-icons/fi'
import { HiOutlineDocumentText, HiOutlineLightBulb, HiOutlineAcademicCap } from 'react-icons/hi'
import { BsStars, BsChatDots, BsShieldCheck } from 'react-icons/bs'

// --- Agent IDs ---
const RESUME_AGENT_ID = '6999dc93d3d55ea1a1fd6eef'
const INTERVIEW_AGENT_ID = '6999dc93067ed23a02cf7e8d'

// --- TypeScript Interfaces ---
interface Suggestion {
  priority: string
  issue: string
  suggestion: string
  before_text: string
  after_text: string
}

interface ResumeSection {
  section_name: string
  suggestions: Suggestion[]
}

interface ResumeAnalysis {
  overall_score: number
  summary_assessment: string
  strengths: string[]
  sections: ResumeSection[]
}

interface InterviewQuestion {
  number: number
  question: string
  difficulty: string
  category: string
  model_answer_framework: string
  confidence_tip: string
}

interface InterviewData {
  mode: string
  questions: InterviewQuestion[]
  general_tips: string[]
}

// --- Sample Data ---
const SAMPLE_RESUME_ANALYSIS: ResumeAnalysis = {
  overall_score: 72,
  summary_assessment: 'Your resume demonstrates solid technical skills but lacks quantifiable achievements and could benefit from better formatting for ATS systems. The professional summary needs to be more targeted, and several experience descriptions should be rewritten to highlight impact rather than duties.',
  strengths: [
    'Strong technical skill set with relevant technologies listed',
    'Clear chronological work history with no gaps',
    'Education section is well-structured with relevant coursework',
    'Good use of action verbs in experience descriptions',
    'Contact information is complete and professional'
  ],
  sections: [
    {
      section_name: 'Professional Summary',
      suggestions: [
        {
          priority: 'High',
          issue: 'Summary is too generic and does not target a specific role',
          suggestion: 'Rewrite to include your target role, years of experience, and 2-3 key differentiators',
          before_text: 'Experienced software developer with skills in various technologies and a passion for building quality software.',
          after_text: 'Full-stack software engineer with 5+ years of experience building scalable web applications using React, Node.js, and AWS. Proven track record of reducing deployment times by 40% and improving user engagement by 25% at Series B startups.'
        }
      ]
    },
    {
      section_name: 'Work Experience',
      suggestions: [
        {
          priority: 'High',
          issue: 'Bullet points describe duties rather than achievements',
          suggestion: 'Use the XYZ formula: Accomplished [X] as measured by [Y] by doing [Z]',
          before_text: 'Responsible for developing and maintaining web applications',
          after_text: 'Developed and shipped 12 customer-facing features that increased user retention by 18%, using React and TypeScript with 95% test coverage'
        },
        {
          priority: 'Medium',
          issue: 'Missing metrics and quantifiable results',
          suggestion: 'Add numbers wherever possible: revenue impact, percentage improvements, team sizes, project scales',
          before_text: 'Improved application performance',
          after_text: 'Optimized database queries and implemented caching, reducing API response times from 2.3s to 180ms (92% improvement) serving 50K daily active users'
        }
      ]
    },
    {
      section_name: 'Skills',
      suggestions: [
        {
          priority: 'Low',
          issue: 'Skills are listed without categorization',
          suggestion: 'Group skills by category (Languages, Frameworks, Tools, Cloud) for better readability',
          before_text: 'JavaScript, React, Node.js, Python, AWS, Docker, Git, PostgreSQL, MongoDB',
          after_text: 'Languages: JavaScript/TypeScript, Python, SQL | Frameworks: React, Next.js, Node.js, Express | Cloud & DevOps: AWS (EC2, S3, Lambda), Docker, CI/CD | Databases: PostgreSQL, MongoDB, Redis'
        }
      ]
    },
    {
      section_name: 'Formatting',
      suggestions: [
        {
          priority: 'Medium',
          issue: 'Resume exceeds one page for mid-level position',
          suggestion: 'Condense to one page by removing outdated experience and trimming verbose descriptions',
          before_text: '2 page resume with extensive detail on all positions',
          after_text: 'Concise 1-page resume focused on the most recent and relevant 3 positions'
        }
      ]
    }
  ]
}

const SAMPLE_INTERVIEW_DATA: InterviewData = {
  mode: 'HR Interview',
  questions: [
    {
      number: 1,
      question: 'Tell me about yourself and why you are interested in this role.',
      difficulty: 'Easy',
      category: 'Introduction',
      model_answer_framework: 'Use the Present-Past-Future formula: Start with your current role and key responsibilities, then briefly mention relevant past experience, and conclude with why this opportunity excites you and aligns with your career goals.',
      confidence_tip: 'Practice your answer until it flows naturally in 60-90 seconds. Record yourself and listen back to identify filler words.'
    },
    {
      number: 2,
      question: 'Describe a challenging project where you had to collaborate with a difficult team member.',
      difficulty: 'Medium',
      category: 'Behavioral',
      model_answer_framework: 'Use the STAR method: Describe the Situation and the team dynamics, the Task you needed to accomplish, the specific Actions you took to address the interpersonal challenge, and the Result including what you learned.',
      confidence_tip: 'Focus on what YOU did, not on blaming the other person. Show emotional intelligence and conflict resolution skills.'
    },
    {
      number: 3,
      question: 'Where do you see yourself in five years?',
      difficulty: 'Easy',
      category: 'Career Goals',
      model_answer_framework: 'Align your answer with the company growth trajectory. Mention skill development, leadership aspirations, and how this role is a stepping stone. Be specific but flexible.',
      confidence_tip: 'Show ambition without appearing like you will leave quickly. Research the company career paths beforehand.'
    },
    {
      number: 4,
      question: 'Tell me about a time you failed and what you learned from it.',
      difficulty: 'Hard',
      category: 'Self-Awareness',
      model_answer_framework: 'Choose a genuine failure (not a humblebrag). Describe the situation honestly, take ownership of your mistake, explain the concrete steps you took to recover, and emphasize the lasting lesson and how it changed your approach.',
      confidence_tip: 'Vulnerability shows maturity. The interviewer is evaluating your growth mindset, not judging your failure.'
    },
    {
      number: 5,
      question: 'Why are you leaving your current position?',
      difficulty: 'Medium',
      category: 'Motivation',
      model_answer_framework: 'Frame positively around growth: seeking new challenges, wanting to expand skills, excited by the mission of the new company. Never speak negatively about current employer.',
      confidence_tip: 'Keep it brief and forward-looking. Rehearse this answer to avoid accidentally sounding negative.'
    }
  ],
  general_tips: [
    'Research the company thoroughly: mission, recent news, products, and culture',
    'Prepare 3-5 questions to ask the interviewer about the team and role',
    'Use the STAR method for all behavioral questions',
    'Dress one level above the company dress code',
    'Send a thank-you email within 24 hours of the interview'
  ]
}

// --- Utility Functions ---

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getPriorityColor(priority: string): string {
  const p = (priority ?? '').toLowerCase()
  if (p === 'high') return 'bg-red-100 text-red-800 border-red-200'
  if (p === 'medium') return 'bg-amber-100 text-amber-800 border-amber-200'
  if (p === 'low') return 'bg-green-100 text-green-800 border-green-200'
  return 'bg-muted text-muted-foreground'
}

function getDifficultyColor(difficulty: string): string {
  const d = (difficulty ?? '').toLowerCase()
  if (d === 'easy') return 'bg-green-100 text-green-800 border-green-200'
  if (d === 'medium') return 'bg-amber-100 text-amber-800 border-amber-200'
  if (d === 'hard') return 'bg-red-100 text-red-800 border-red-200'
  return 'bg-muted text-muted-foreground'
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'text-green-700'
  if (score >= 60) return 'text-amber-700'
  return 'text-red-700'
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Sidebar Component ---
function Sidebar({
  activeView,
  setActiveView,
  activeAgentId
}: {
  activeView: string
  setActiveView: (v: 'resume' | 'interview') => void
  activeAgentId: string | null
}) {
  return (
    <div className="w-64 border-r border-border flex flex-col h-full flex-shrink-0" style={{ background: 'hsl(var(--sidebar-background))' }}>
      <div className="p-6 border-b border-border">
        <h1 className="font-serif text-xl font-bold tracking-tight" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
          Career Prep Assistant
        </h1>
        <p className="text-xs mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Improve your resume and ace your interviews
        </p>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        <button
          onClick={() => setActiveView('resume')}
          className={cn(
            'w-full flex items-center gap-3 px-4 py-3 text-sm font-sans transition-colors text-left',
            activeView === 'resume'
              ? 'bg-primary text-primary-foreground font-medium'
              : 'hover:bg-muted text-foreground'
          )}
        >
          <HiOutlineDocumentText className="w-5 h-5 flex-shrink-0" />
          <span>Resume Review</span>
        </button>
        <button
          onClick={() => setActiveView('interview')}
          className={cn(
            'w-full flex items-center gap-3 px-4 py-3 text-sm font-sans transition-colors text-left',
            activeView === 'interview'
              ? 'bg-primary text-primary-foreground font-medium'
              : 'hover:bg-muted text-foreground'
          )}
        >
          <HiOutlineAcademicCap className="w-5 h-5 flex-shrink-0" />
          <span>Interview Prep</span>
        </button>
      </nav>

      <div className="p-4 border-t border-border">
        <div className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Agents
          </p>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs">
              <span className={cn('w-2 h-2 flex-shrink-0', activeAgentId === RESUME_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
              <span className="truncate" style={{ color: 'hsl(var(--sidebar-foreground))' }}>Resume Improvement</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className={cn('w-2 h-2 flex-shrink-0', activeAgentId === INTERVIEW_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
              <span className="truncate" style={{ color: 'hsl(var(--sidebar-foreground))' }}>Interview Prep</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// --- File Dropzone ---
function FileDropzone({
  file,
  onFileSelect,
  uploading,
  uploadError,
  uploadSuccess
}: {
  file: File | null
  onFileSelect: (f: File) => void
  uploading: boolean
  uploadError: string | null
  uploadSuccess: boolean
}) {
  const [dragOver, setDragOver] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const validateFile = (f: File): string | null => {
    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    const validExtensions = ['.pdf', '.docx']
    const ext = f.name.toLowerCase().substring(f.name.lastIndexOf('.'))
    if (!validTypes.includes(f.type) && !validExtensions.includes(ext)) {
      return 'Only PDF and DOCX files are accepted'
    }
    if (f.size > 10 * 1024 * 1024) {
      return 'File must be under 10MB'
    }
    return null
  }

  const handleFile = (f: File) => {
    const err = validateFile(f)
    if (err) {
      setFileError(err)
      return
    }
    setFileError(null)
    onFileSelect(f)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = () => setDragOver(false)

  return (
    <div className="space-y-3">
      <div
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          'border-2 border-dashed p-8 text-center cursor-pointer transition-colors',
          dragOver ? 'border-primary bg-muted/50' : 'border-border hover:border-primary/50',
          file ? 'border-solid' : ''
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) handleFile(f)
          }}
        />
        {file ? (
          <div className="flex items-center justify-center gap-3">
            <FiFile className="w-6 h-6 text-foreground" />
            <div className="text-left">
              <p className="text-sm font-medium font-sans">{file.name}</p>
              <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
            {uploadSuccess && <FiCheck className="w-5 h-5 text-green-600" />}
            {uploading && <FiRefreshCw className="w-5 h-5 text-muted-foreground animate-spin" />}
          </div>
        ) : (
          <div className="space-y-2">
            <FiUpload className="w-8 h-8 mx-auto text-muted-foreground" />
            <p className="text-sm font-sans text-muted-foreground">
              Drop your resume here or click to browse
            </p>
            <p className="text-xs text-muted-foreground">
              PDF or DOCX, up to 10MB
            </p>
          </div>
        )}
      </div>
      {fileError && (
        <p className="text-xs text-red-600 flex items-center gap-1">
          <FiX className="w-3 h-3" /> {fileError}
        </p>
      )}
      {uploadError && (
        <p className="text-xs text-red-600 flex items-center gap-1">
          <FiX className="w-3 h-3" /> {uploadError}
        </p>
      )}
    </div>
  )
}

// --- Score Display ---
function ScoreDisplay({ score }: { score: number }) {
  return (
    <div className="text-center space-y-3">
      <p className={cn('font-serif text-6xl font-bold tracking-tight', getScoreColor(score))}>
        {score}
      </p>
      <p className="text-xs uppercase tracking-wider text-muted-foreground font-sans">
        Overall Score
      </p>
      <Progress value={score} className="h-2" />
    </div>
  )
}

// --- Suggestion Card ---
function SuggestionCard({ suggestion }: { suggestion: Suggestion }) {
  return (
    <div className="border border-border p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1">
          <Badge variant="outline" className={cn('text-xs font-sans', getPriorityColor(suggestion?.priority ?? ''))}>
            {suggestion?.priority ?? 'Unknown'} Priority
          </Badge>
          <p className="text-sm font-sans font-medium mt-2">{suggestion?.issue ?? ''}</p>
        </div>
      </div>
      <p className="text-sm font-sans text-muted-foreground leading-relaxed">{suggestion?.suggestion ?? ''}</p>
      {(suggestion?.before_text || suggestion?.after_text) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {suggestion?.before_text && (
            <div className="p-3 bg-red-50 border border-red-200">
              <p className="text-xs uppercase tracking-wider text-red-600 font-medium mb-1 font-sans">Before</p>
              <p className="text-xs font-mono leading-relaxed text-red-900">{suggestion.before_text}</p>
            </div>
          )}
          {suggestion?.after_text && (
            <div className="p-3 bg-green-50 border border-green-200">
              <p className="text-xs uppercase tracking-wider text-green-600 font-medium mb-1 font-sans">After</p>
              <p className="text-xs font-mono leading-relaxed text-green-900">{suggestion.after_text}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// --- Resume Review View ---
function ResumeReviewView({
  file,
  setFile,
  targetRole,
  setTargetRole,
  analysis,
  setAnalysis,
  uploadedAssetIds,
  setUploadedAssetIds,
  setResumeText,
  setActiveAgentId,
  showSampleData,
}: {
  file: File | null
  setFile: (f: File | null) => void
  targetRole: string
  setTargetRole: (v: string) => void
  analysis: ResumeAnalysis | null
  setAnalysis: (v: ResumeAnalysis | null) => void
  uploadedAssetIds: string[]
  setUploadedAssetIds: (v: string[]) => void
  setResumeText: (v: string) => void
  setActiveAgentId: (v: string | null) => void
  showSampleData: boolean
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [analyzeError, setAnalyzeError] = useState<string | null>(null)

  const displayAnalysis = showSampleData ? SAMPLE_RESUME_ANALYSIS : analysis

  const handleFileSelect = async (f: File) => {
    setFile(f)
    setUploadError(null)
    setUploadSuccess(false)
    setUploading(true)
    try {
      const uploadResult = await uploadFiles(f)
      if (uploadResult.success && Array.isArray(uploadResult.asset_ids) && uploadResult.asset_ids.length > 0) {
        setUploadedAssetIds(uploadResult.asset_ids)
        setUploadSuccess(true)
        setResumeText(f.name)
      } else {
        setUploadError(uploadResult.error ?? uploadResult.message ?? 'Upload failed')
      }
    } catch {
      setUploadError('Network error during upload')
    }
    setUploading(false)
  }

  const handleAnalyze = async () => {
    if (uploadedAssetIds.length === 0 && !showSampleData) return
    setAnalyzing(true)
    setAnalyzeError(null)
    setActiveAgentId(RESUME_AGENT_ID)

    try {
      const message = `Please analyze this resume${targetRole ? ` for the role of ${targetRole}` : ''}. Provide detailed improvement suggestions with overall_score, summary_assessment, strengths, and sections with suggestions including priority, issue, suggestion, before_text, and after_text.`
      const result = await callAIAgent(message, RESUME_AGENT_ID, { assets: uploadedAssetIds })

      if (result.success) {
        let parsed = result?.response?.result
        if (typeof parsed === 'string') {
          parsed = parseLLMJson(parsed)
        }
        if (parsed && typeof parsed === 'object') {
          setAnalysis(parsed as ResumeAnalysis)
        } else {
          setAnalyzeError('Unable to parse analysis results. Please try again.')
        }
      } else {
        setAnalyzeError(result.error ?? 'Analysis failed. Please try again.')
      }
    } catch {
      setAnalyzeError('Network error during analysis')
    }

    setAnalyzing(false)
    setActiveAgentId(null)
  }

  const totalSuggestions = Array.isArray(displayAnalysis?.sections)
    ? displayAnalysis.sections.reduce((sum, sec) => sum + (Array.isArray(sec?.suggestions) ? sec.suggestions.length : 0), 0)
    : 0

  return (
    <div className="flex-1 overflow-hidden">
      <ScrollArea className="h-full">
        <div className="p-8 max-w-6xl mx-auto">
          <div className="mb-8">
            <h2 className="font-serif text-3xl font-bold tracking-tight">Resume Review</h2>
            <p className="text-sm font-sans text-muted-foreground mt-1 leading-relaxed">
              Upload your resume to receive detailed improvement suggestions powered by AI
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* Left Column - Upload */}
            <div className="lg:col-span-2 space-y-6">
              <Card className="border border-border shadow-none">
                <CardHeader className="pb-4">
                  <CardTitle className="font-serif text-lg font-semibold">Upload Resume</CardTitle>
                  <CardDescription className="font-sans text-sm">
                    Drag and drop or click to select your resume file
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FileDropzone
                    file={file}
                    onFileSelect={handleFileSelect}
                    uploading={uploading}
                    uploadError={uploadError}
                    uploadSuccess={uploadSuccess}
                  />

                  <div className="space-y-2">
                    <Label htmlFor="target-role" className="font-sans text-sm font-medium">
                      Target Role (optional)
                    </Label>
                    <Input
                      id="target-role"
                      placeholder="e.g., Senior Software Engineer"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="font-sans text-sm"
                    />
                    <p className="text-xs text-muted-foreground font-sans">
                      Providing a target role enables role-specific suggestions
                    </p>
                  </div>

                  <Button
                    onClick={handleAnalyze}
                    disabled={analyzing || (uploadedAssetIds.length === 0 && !showSampleData)}
                    className="w-full font-sans"
                  >
                    {analyzing ? (
                      <>
                        <FiRefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Analyzing...
                      </>
                    ) : displayAnalysis ? (
                      <>
                        <FiRefreshCw className="mr-2 h-4 w-4" />
                        Re-analyze Resume
                      </>
                    ) : (
                      <>
                        <BsStars className="mr-2 h-4 w-4" />
                        Analyze Resume
                      </>
                    )}
                  </Button>

                  {analyzeError && (
                    <p className="text-xs text-red-600 flex items-center gap-1 font-sans">
                      <FiX className="w-3 h-3 flex-shrink-0" /> {analyzeError}
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Score Card */}
              {displayAnalysis && (
                <Card className="border border-border shadow-none">
                  <CardContent className="pt-6">
                    <ScoreDisplay score={displayAnalysis?.overall_score ?? 0} />
                  </CardContent>
                  <CardFooter className="flex-col items-start pt-0">
                    <Separator className="mb-4" />
                    <p className="text-xs text-muted-foreground font-sans">
                      {totalSuggestions} suggestion{totalSuggestions !== 1 ? 's' : ''} across {Array.isArray(displayAnalysis?.sections) ? displayAnalysis.sections.length : 0} sections
                    </p>
                  </CardFooter>
                </Card>
              )}
            </div>

            {/* Right Column - Results */}
            <div className="lg:col-span-3 space-y-6">
              {analyzing ? (
                <div className="space-y-4">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-48 w-full" />
                  <Skeleton className="h-48 w-full" />
                  <Skeleton className="h-32 w-full" />
                </div>
              ) : displayAnalysis ? (
                <>
                  {/* Summary Assessment */}
                  <Card className="border border-border shadow-none">
                    <CardHeader className="pb-3">
                      <CardTitle className="font-serif text-lg font-semibold">Assessment Summary</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="font-sans text-sm text-muted-foreground leading-relaxed">
                        {renderMarkdown(displayAnalysis?.summary_assessment ?? '')}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Strengths */}
                  {Array.isArray(displayAnalysis?.strengths) && displayAnalysis.strengths.length > 0 && (
                    <Card className="border border-border shadow-none">
                      <CardHeader className="pb-3">
                        <CardTitle className="font-serif text-lg font-semibold flex items-center gap-2">
                          <BsShieldCheck className="w-5 h-5 text-green-600" />
                          Strengths
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {displayAnalysis.strengths.map((s, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm font-sans leading-relaxed">
                              <FiCheck className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}

                  {/* Sections with Suggestions */}
                  {Array.isArray(displayAnalysis?.sections) && displayAnalysis.sections.length > 0 && (
                    <Card className="border border-border shadow-none">
                      <CardHeader className="pb-3">
                        <CardTitle className="font-serif text-lg font-semibold">Improvement Suggestions</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Accordion type="multiple" defaultValue={displayAnalysis.sections.map((_, i) => `section-${i}`)} className="space-y-2">
                          {displayAnalysis.sections.map((section, i) => (
                            <AccordionItem key={i} value={`section-${i}`} className="border border-border">
                              <AccordionTrigger className="px-4 py-3 hover:no-underline font-sans text-sm font-medium">
                                <div className="flex items-center gap-3">
                                  <span>{section?.section_name ?? `Section ${i + 1}`}</span>
                                  <Badge variant="secondary" className="text-xs font-sans">
                                    {Array.isArray(section?.suggestions) ? section.suggestions.length : 0}
                                  </Badge>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="px-4 pb-4">
                                <div className="space-y-4 pt-2">
                                  {Array.isArray(section?.suggestions) && section.suggestions.map((suggestion, j) => (
                                    <SuggestionCard key={j} suggestion={suggestion} />
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          ))}
                        </Accordion>
                      </CardContent>
                    </Card>
                  )}
                </>
              ) : (
                <Card className="border border-border shadow-none">
                  <CardContent className="py-16 text-center">
                    <HiOutlineDocumentText className="w-12 h-12 mx-auto text-muted-foreground/40 mb-4" />
                    <p className="font-serif text-lg font-semibold mb-2">Upload your resume to get started</p>
                    <p className="text-sm font-sans text-muted-foreground max-w-sm mx-auto leading-relaxed">
                      Our AI agent will analyze your resume and provide actionable improvement suggestions organized by section with before and after examples.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

// --- Question Card ---
function QuestionCard({
  question,
  isSelected,
  onClick
}: {
  question: InterviewQuestion
  isSelected: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-4 border transition-colors',
        isSelected
          ? 'border-primary bg-muted/50'
          : 'border-border hover:border-primary/40'
      )}
    >
      <div className="flex items-start gap-3">
        <span className="text-xs font-mono text-muted-foreground mt-0.5 flex-shrink-0">
          {String(question?.number ?? 0).padStart(2, '0')}
        </span>
        <div className="flex-1 min-w-0 space-y-2">
          <p className="text-sm font-sans font-medium leading-relaxed line-clamp-2">{question?.question ?? ''}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className={cn('text-xs font-sans', getDifficultyColor(question?.difficulty ?? ''))}>
              {question?.difficulty ?? 'Unknown'}
            </Badge>
            <Badge variant="secondary" className="text-xs font-sans">
              {question?.category ?? 'General'}
            </Badge>
          </div>
        </div>
        <FiChevronRight className={cn('w-4 h-4 mt-1 flex-shrink-0 transition-transform', isSelected ? 'text-foreground' : 'text-muted-foreground')} />
      </div>
    </button>
  )
}

// --- Interview Prep View ---
function InterviewPrepView({
  targetRole,
  resumeText,
  uploadedAssetIds,
  setActiveAgentId,
  showSampleData,
}: {
  targetRole: string
  resumeText: string
  uploadedAssetIds: string[]
  setActiveAgentId: (v: string | null) => void
  showSampleData: boolean
}) {
  const [mode, setMode] = useState<'HR Interview' | 'Technical Interview'>('HR Interview')
  const [interviewData, setInterviewData] = useState<InterviewData | null>(null)
  const [selectedQuestion, setSelectedQuestion] = useState<InterviewQuestion | null>(null)
  const [userAnswer, setUserAnswer] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [feedbackLoading, setFeedbackLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState('')

  useEffect(() => {
    setSessionId(crypto.randomUUID())
  }, [])

  const displayData = showSampleData ? SAMPLE_INTERVIEW_DATA : interviewData
  const displayQuestions = Array.isArray(displayData?.questions) ? displayData.questions : []

  const handleStartPractice = async () => {
    setLoading(true)
    setError(null)
    setSelectedQuestion(null)
    setUserAnswer('')
    setFeedback(null)
    setActiveAgentId(INTERVIEW_AGENT_ID)

    try {
      const resumeContext = resumeText ? `Based on the uploaded resume (${resumeText}).` : 'No resume uploaded yet.'
      const message = `${resumeContext} Generate ${mode} interview questions. The candidate is preparing for ${targetRole || 'a general'} interview. Please provide questions with number, question, difficulty (Easy/Medium/Hard), category, model_answer_framework, and confidence_tip. Also include general_tips.`

      const result = await callAIAgent(message, INTERVIEW_AGENT_ID, {
        session_id: sessionId,
        assets: uploadedAssetIds.length > 0 ? uploadedAssetIds : undefined,
      })

      if (result.success) {
        let parsed = result?.response?.result
        if (typeof parsed === 'string') {
          parsed = parseLLMJson(parsed)
        }
        if (parsed && typeof parsed === 'object') {
          setInterviewData(parsed as InterviewData)
        } else {
          setError('Unable to parse interview questions. Please try again.')
        }
      } else {
        setError(result.error ?? 'Failed to generate questions. Please try again.')
      }
    } catch {
      setError('Network error during question generation')
    }

    setLoading(false)
    setActiveAgentId(null)
  }

  const handleGetFeedback = async () => {
    if (!selectedQuestion || !userAnswer.trim()) return
    setFeedbackLoading(true)
    setFeedbackError(null)
    setActiveAgentId(INTERVIEW_AGENT_ID)

    try {
      const feedbackMessage = `The interview question was: "${selectedQuestion.question}"
My answer: "${userAnswer}"
Please provide detailed feedback on my answer. Evaluate clarity, relevance, structure, and suggest improvements.`

      const result = await callAIAgent(feedbackMessage, INTERVIEW_AGENT_ID, { session_id: sessionId })

      if (result.success) {
        let parsed = result?.response?.result
        const text = typeof parsed === 'string'
          ? parsed
          : parsed?.text ?? parsed?.feedback ?? parsed?.message ?? parsed?.response ?? JSON.stringify(parsed)
        setFeedback(text)
      } else {
        setFeedbackError(result.error ?? 'Failed to get feedback')
      }
    } catch {
      setFeedbackError('Network error while getting feedback')
    }

    setFeedbackLoading(false)
    setActiveAgentId(null)
  }

  return (
    <div className="flex-1 overflow-hidden">
      <ScrollArea className="h-full">
        <div className="p-8 max-w-6xl mx-auto">
          <div className="mb-8">
            <h2 className="font-serif text-3xl font-bold tracking-tight">Interview Prep</h2>
            <p className="text-sm font-sans text-muted-foreground mt-1 leading-relaxed">
              Practice with AI-generated interview questions tailored to your resume and target role
            </p>
          </div>

          {/* Mode Toggle + Start */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
            <Tabs value={mode} onValueChange={(v) => setMode(v as 'HR Interview' | 'Technical Interview')} className="flex-shrink-0">
              <TabsList className="font-sans">
                <TabsTrigger value="HR Interview" className="text-sm">HR Interview</TabsTrigger>
                <TabsTrigger value="Technical Interview" className="text-sm">Technical Interview</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button onClick={handleStartPractice} disabled={loading} className="font-sans">
              {loading ? (
                <>
                  <FiRefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : displayData ? (
                <>
                  <FiRefreshCw className="mr-2 h-4 w-4" />
                  Regenerate Questions
                </>
              ) : (
                <>
                  <BsStars className="mr-2 h-4 w-4" />
                  Start Practice
                </>
              )}
            </Button>
            {!resumeText && (
              <p className="text-xs text-muted-foreground font-sans">
                Upload a resume first for personalized questions
              </p>
            )}
          </div>

          {error && (
            <div className="mb-6 p-3 border border-red-200 bg-red-50 text-red-800 text-sm font-sans flex items-center gap-2">
              <FiX className="w-4 h-4 flex-shrink-0" /> {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              <div className="lg:col-span-2 space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
              <div className="lg:col-span-3 space-y-4">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            </div>
          ) : displayData && displayQuestions.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              {/* Question List */}
              <div className="lg:col-span-2 space-y-2">
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-sans font-medium mb-3">
                  {displayQuestions.length} Questions -- {displayData?.mode ?? mode}
                </p>
                {displayQuestions.map((q, i) => (
                  <QuestionCard
                    key={i}
                    question={q}
                    isSelected={selectedQuestion?.number === q?.number}
                    onClick={() => {
                      setSelectedQuestion(q)
                      setUserAnswer('')
                      setFeedback(null)
                      setFeedbackError(null)
                    }}
                  />
                ))}

                {/* General Tips */}
                {Array.isArray(displayData?.general_tips) && displayData.general_tips.length > 0 && (
                  <Card className="border border-border shadow-none mt-4">
                    <CardHeader className="pb-3">
                      <CardTitle className="font-serif text-base font-semibold flex items-center gap-2">
                        <HiOutlineLightBulb className="w-5 h-5 text-amber-500" />
                        General Tips
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {displayData.general_tips.map((tip, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs font-sans text-muted-foreground leading-relaxed">
                            <FiCheck className="w-3 h-3 text-green-600 mt-0.5 flex-shrink-0" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Practice Area */}
              <div className="lg:col-span-3 space-y-6">
                {selectedQuestion ? (
                  <>
                    {/* Question Display */}
                    <Card className="border border-border shadow-none">
                      <CardHeader className="pb-3">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className={cn('text-xs font-sans', getDifficultyColor(selectedQuestion?.difficulty ?? ''))}>
                            {selectedQuestion?.difficulty ?? 'Unknown'}
                          </Badge>
                          <Badge variant="secondary" className="text-xs font-sans">
                            {selectedQuestion?.category ?? 'General'}
                          </Badge>
                          <span className="text-xs font-mono text-muted-foreground ml-auto">
                            Q{selectedQuestion?.number ?? 0}
                          </span>
                        </div>
                        <CardTitle className="font-serif text-xl font-semibold leading-relaxed">
                          {selectedQuestion?.question ?? ''}
                        </CardTitle>
                      </CardHeader>
                    </Card>

                    {/* Model Answer Framework */}
                    {selectedQuestion?.model_answer_framework && (
                      <Card className="border border-border shadow-none bg-secondary/30">
                        <CardHeader className="pb-3">
                          <CardTitle className="font-serif text-base font-semibold flex items-center gap-2">
                            <HiOutlineAcademicCap className="w-5 h-5" />
                            Model Answer Framework
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="font-sans text-sm text-muted-foreground leading-relaxed">
                            {renderMarkdown(selectedQuestion.model_answer_framework)}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {/* Confidence Tip */}
                    {selectedQuestion?.confidence_tip && (
                      <Card className="border border-amber-200 shadow-none bg-amber-50/50">
                        <CardContent className="pt-4 pb-4">
                          <div className="flex items-start gap-3">
                            <HiOutlineLightBulb className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                            <div>
                              <p className="text-xs uppercase tracking-wider font-medium text-amber-700 mb-1 font-sans">
                                Confidence Tip
                              </p>
                              <p className="text-sm font-sans text-amber-900 leading-relaxed">
                                {selectedQuestion.confidence_tip}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {/* Practice Answer */}
                    <Card className="border border-border shadow-none">
                      <CardHeader className="pb-3">
                        <CardTitle className="font-serif text-base font-semibold flex items-center gap-2">
                          <BsChatDots className="w-5 h-5" />
                          Practice Your Answer
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <Textarea
                          placeholder="Type your answer here... Practice articulating your response before hitting the feedback button."
                          value={userAnswer}
                          onChange={(e) => setUserAnswer(e.target.value)}
                          rows={6}
                          className="font-sans text-sm resize-none"
                        />
                        <Button
                          onClick={handleGetFeedback}
                          disabled={feedbackLoading || !userAnswer.trim()}
                          className="font-sans"
                        >
                          {feedbackLoading ? (
                            <>
                              <FiRefreshCw className="mr-2 h-4 w-4 animate-spin" />
                              Getting Feedback...
                            </>
                          ) : (
                            <>
                              <FiSend className="mr-2 h-4 w-4" />
                              Get Feedback
                            </>
                          )}
                        </Button>
                        {feedbackError && (
                          <p className="text-xs text-red-600 flex items-center gap-1 font-sans">
                            <FiX className="w-3 h-3 flex-shrink-0" /> {feedbackError}
                          </p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Feedback Display */}
                    {feedbackLoading && (
                      <div className="space-y-3">
                        <Skeleton className="h-8 w-2/3" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-4/5" />
                      </div>
                    )}

                    {feedback && !feedbackLoading && (
                      <Card className="border border-border shadow-none">
                        <CardHeader className="pb-3">
                          <CardTitle className="font-serif text-base font-semibold flex items-center gap-2">
                            <BsStars className="w-5 h-5" />
                            AI Feedback
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            {/* User Answer Bubble */}
                            <div className="flex justify-end">
                              <div className="bg-primary text-primary-foreground p-3 max-w-[80%]">
                                <p className="text-xs font-sans mb-1 opacity-70">Your Answer</p>
                                <p className="text-sm font-sans leading-relaxed">{userAnswer}</p>
                              </div>
                            </div>
                            {/* Feedback Bubble */}
                            <div className="flex justify-start">
                              <div className="bg-muted p-3 max-w-[90%]">
                                <p className="text-xs font-sans mb-1 text-muted-foreground">AI Feedback</p>
                                <div className="font-sans text-sm leading-relaxed">
                                  {renderMarkdown(feedback)}
                                </div>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </>
                ) : (
                  <Card className="border border-border shadow-none">
                    <CardContent className="py-16 text-center">
                      <BsChatDots className="w-12 h-12 mx-auto text-muted-foreground/40 mb-4" />
                      <p className="font-serif text-lg font-semibold mb-2">Select a question to practice</p>
                      <p className="text-sm font-sans text-muted-foreground max-w-sm mx-auto leading-relaxed">
                        Choose a question from the list to view the model answer framework, confidence tips, and practice your response with AI feedback.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          ) : (
            <Card className="border border-border shadow-none">
              <CardContent className="py-16 text-center">
                <HiOutlineAcademicCap className="w-12 h-12 mx-auto text-muted-foreground/40 mb-4" />
                <p className="font-serif text-lg font-semibold mb-2">Select a mode and start practicing</p>
                <p className="text-sm font-sans text-muted-foreground max-w-sm mx-auto leading-relaxed">
                  Choose between HR Interview and Technical Interview modes, then click Start Practice to generate questions customized to your resume and target role.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

// --- Main Page ---
export default function Page() {
  const [activeView, setActiveView] = useState<'resume' | 'interview'>('resume')
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Resume state
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [uploadedAssetIds, setUploadedAssetIds] = useState<string[]>([])
  const [targetRole, setTargetRole] = useState('')
  const [resumeAnalysis, setResumeAnalysis] = useState<ResumeAnalysis | null>(null)
  const [resumeText, setResumeText] = useState('')

  return (
    <ErrorBoundary>
      <div className="min-h-screen h-screen bg-background text-foreground flex overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          activeView={activeView}
          setActiveView={setActiveView}
          activeAgentId={activeAgentId}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Bar */}
          <div className="border-b border-border px-8 py-3 flex items-center justify-between flex-shrink-0" style={{ background: 'hsl(var(--card))' }}>
            <div className="flex items-center gap-3">
              <h3 className="font-serif text-sm font-semibold">
                {activeView === 'resume' ? 'Resume Review' : 'Interview Prep'}
              </h3>
              {activeAgentId && (
                <Badge variant="secondary" className="text-xs font-sans animate-pulse">
                  Processing
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs font-sans text-muted-foreground cursor-pointer">
                Sample Data
              </Label>
              <button
                id="sample-toggle"
                role="switch"
                aria-checked={showSampleData}
                onClick={() => setShowSampleData(!showSampleData)}
                className={cn(
                  'relative inline-flex h-5 w-9 items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  showSampleData ? 'bg-primary' : 'bg-muted'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4 w-4 transform bg-background transition-transform border border-border',
                    showSampleData ? 'translate-x-4' : 'translate-x-0.5'
                  )}
                />
              </button>
            </div>
          </div>

          {/* View Content */}
          {activeView === 'resume' ? (
            <ResumeReviewView
              file={resumeFile}
              setFile={setResumeFile}
              targetRole={targetRole}
              setTargetRole={setTargetRole}
              analysis={resumeAnalysis}
              setAnalysis={setResumeAnalysis}
              uploadedAssetIds={uploadedAssetIds}
              setUploadedAssetIds={setUploadedAssetIds}
              setResumeText={setResumeText}
              setActiveAgentId={setActiveAgentId}
              showSampleData={showSampleData}
            />
          ) : (
            <InterviewPrepView
              targetRole={targetRole}
              resumeText={resumeText}
              uploadedAssetIds={uploadedAssetIds}
              setActiveAgentId={setActiveAgentId}
              showSampleData={showSampleData}
            />
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}
