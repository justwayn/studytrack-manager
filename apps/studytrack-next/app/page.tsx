import Image from "next/image";
import {
  ArrowUp,
  CalendarClock,
  CalendarDays,
  Check,
  ClipboardList,
  ListTodo,
  Plus,
  Timer,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import {
  DemoTrigger,
  LandingInteractions,
  Reveal,
} from "@/components/landing/interactions";
import "@/styles/workspace-base.css";
import "@/styles/landing.css";

export const metadata = {
  title: "StudyTrack Manager — A little structure. A lot less stress.",
  description:
    "Turn overwhelming assignments into achievable daily steps. Plan your studies, track deadlines, and make room for life.",
};

export default function LandingPage() {
  return (
    <LandingInteractions>
      <main id="main">
        <section className="hero">
          <div className="hero-glow" aria-hidden="true"></div>
          <div className="ceiling-grid" aria-hidden="true"></div>
          <div className="floor-grid" aria-hidden="true">
            <div className="grid-plane"></div>
          </div>
          <div className="star star-one" aria-hidden="true"></div>
          <div className="star star-two" aria-hidden="true"></div>
          <div className="star star-three" aria-hidden="true"></div>
          <Link
            className="asset-float float-eth"
            href="/planner"
            aria-label="Plan your study time"
          >
            <Timer className="landing-icon" aria-hidden="true" focusable="false" />
          </Link>
          <Link
            className="asset-float float-btc"
            href="/planner"
            aria-label="Explore your tasks"
          >
            <Check className="landing-icon" aria-hidden="true" focusable="false" />
          </Link>
          <Link
            className="asset-float float-nvda"
            href="/dashboard"
            aria-label="View your schedule"
          >
            <CalendarDays className="landing-icon" aria-hidden="true" focusable="false" />
          </Link>
          <div className="hero-content">
            <div className="eyebrow hero-badge">
              <span className="tiny-orbit"></span> A little structure. A lot
              less stress.
            </div>
            <h1>
              Take charge of your studies.
              <br />
              Make progress with <em>confidence.</em>
            </h1>
            <p>
              Turn big assignments into small, achievable steps. Organize your
              <br className="desktop-only" /> deadlines, find your focus, and
              make room for life beyond studying.
            </p>
            <div className="hero-buttons">
              <Link className="btn btn-white" href="/planner">
                Find your study rhythm
              </Link>
              <DemoTrigger />
            </div>
            <span className="hero-note">
              Your next chapter starts with one small step.
            </span>
          </div>
          <div className="market-strip">
            <span className="market-label">LESS OVERWHELM. MORE MOMENTUM.</span>
            <div className="market-names">
              <span>
                <ClipboardList className="landing-icon" aria-hidden="true" focusable="false" /> Assignments
              </span>
              <span>
                <ListTodo className="landing-icon" aria-hidden="true" focusable="false" /> Study plans
              </span>
              <span>
                <CalendarClock className="landing-icon" aria-hidden="true" focusable="false" /> Deadlines
              </span>
              <span>
                <Timer className="landing-icon" aria-hidden="true" focusable="false" /> Focus
              </span>
              <span>
                <TrendingUp className="landing-icon" aria-hidden="true" focusable="false" /> Progress
              </span>
            </div>
          </div>
        </section>
        <section className="section platform-section" id="platform">
          <Reveal className="section-head">
            <span className="eyebrow pill">YOUR STUDENT LIFE, TOGETHER</span>
            <h2>
              Less “where do I start?”
              <br />
              <em>More “I’ve got this.”</em>
            </h2>
            <p>
              A calmer home for your tasks, your time, and your next small win.
            </p>
          </Reveal>
          <Reveal
            href="/dashboard"
            className="preview-window"
            label="Open interactive student dashboard"
          >
            <div className="preview-top">
              <span className="brand">
                <Image
                  className="brand-logo"
                  src="/assets/studytrack-logo.png"
                  alt="STM — Smart Task Mentor"
                  width={52}
                  height={52}
                  unoptimized
                />{" "}
                StudyTrack
              </span>
              <span>Your week at a glance</span>
              <span className="preview-avatar">JD</span>
            </div>
            <div className="preview-content">
              <span className="muted text-sm">One step closer, every day</span>
              <div className="preview-value">
                Small steps.<span> Real progress.</span>
              </div>
              <span className="positive text-sm">
                Your plan, at a pace that works for you.
              </span>
              <div className="landing-task-list">
                <div>
                  <span className="task-check checked"><Check className="landing-icon" aria-hidden="true" focusable="false" /></span>
                  <span>
                    Outline your research question
                    <small>Research Methods · 25 min</small>
                  </span>
                  <span className="mini-tag">Done</span>
                </div>
                <div>
                  <span className="task-check"></span>
                  <span>
                    Review chapter 3 notes<small>Mathematics · 30 min</small>
                  </span>
                  <span className="mini-tag">Up next</span>
                </div>
                <div>
                  <span className="task-check"></span>
                  <span>
                    Draft your introduction
                    <small>Academic Writing · 45 min</small>
                  </span>
                  <span className="muted text-xs">Tomorrow</span>
                </div>
              </div>
              <div className="preview-stats">
                <div>
                  <span>See what matters</span>
                  <b>Clear priorities</b>
                </div>
                <div>
                  <span>Make time</span>
                  <b>Flexible plans</b>
                </div>
                <div>
                  <span>Keep going</span>
                  <b>Visible progress</b>
                </div>
              </div>
            </div>
            <span className="preview-caption">
              Take a look inside your dashboard
            </span>
          </Reveal>
        </section>
        <section className="section" id="features">
          <Reveal className="section-head">
            <span className="eyebrow pill">MADE FOR THE WAY YOU STUDY</span>
            <h2>
              Big ambitions.
              <br />
              <em>Manageable beginnings.</em>
            </h2>
          </Reveal>
          <div className="feature-grid">
            <Reveal className="feature-card" tag="article">
              <span className="feature-number">01 / BREAK IT DOWN</span>
              <div className="watch-visual">
                <div>
                  <span className="coin-icon">1</span>
                  <span>
                    Understand the brief<small>Start with the essentials</small>
                  </span>
                  <b className="positive">15m</b>
                </div>
                <div>
                  <span className="coin-icon">2</span>
                  <span>
                    Build an outline<small>Give your ideas a direction</small>
                  </span>
                  <b className="positive">30m</b>
                </div>
                <div>
                  <span className="coin-icon">3</span>
                  <span>
                    Create your first draft
                    <small>Progress over perfection</small>
                  </span>
                  <b className="positive">45m</b>
                </div>
              </div>
              <h3>A next step, not a mountain.</h3>
              <p>
                Turn an assignment into a practical checklist. Adjust each step
                to fit your subject and workload.
              </p>
            </Reveal>
            <Reveal className="feature-card" tag="article">
              <span className="feature-number">02 / FIND YOUR RHYTHM</span>
              <div className="allocation-mini">
                <div className="mini-ring">
                  <span>
                    Time to focus
                    <br />
                    <strong>25:00</strong>
                  </span>
                </div>
                <span className="orbit-label ol-one">Your pace</span>
                <span className="orbit-label ol-two">One task</span>
                <span className="orbit-label ol-three">A fresh start</span>
              </div>
              <h3>Give your attention a home.</h3>
              <p>
                Choose a study block that works for you. Start, pause, and come
                back without losing your place.
              </p>
            </Reveal>
            <Reveal className="feature-card" tag="article">
              <span className="feature-number">03 / SEE YOUR PROGRESS</span>
              <div className="insight-visual">
                <span className="muted text-sm">One step at a time</span>
                <strong>
                  You’re moving. <small>Keep going.</small>
                </strong>
                <div className="mini-bars" aria-hidden="true">
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                </div>
              </div>
              <h3>Make small wins visible.</h3>
              <p>
                Check off tasks, keep deadlines in sight, and see your progress
                grow with every study session.
              </p>
            </Reveal>
          </div>
        </section>
        <section className="section steps-section" id="how-it-works">
          <Reveal>
            <span className="eyebrow pill">FROM OVERWHELMED TO ON TRACK</span>
            <h2>
              Your next chapter.
              <br />
              <em>Three simple steps.</em>
            </h2>
            <Link className="btn btn-white" href="/planner">
              Create your first plan
            </Link>
          </Reveal>
          <div className="steps">
            <Reveal tag="article">
              <span>01</span>
              <div>
                <h3>Get it out of your head</h3>
                <p>
                  Add your assignment, subject, and deadline. Give everything a
                  place to live.
                </p>
              </div>
            </Reveal>
            <Reveal tag="article">
              <span>02</span>
              <div>
                <h3>Make a plan you can follow</h3>
                <p>
                  Break the work into smaller steps and spread them across the
                  time you have.
                </p>
              </div>
            </Reveal>
            <Reveal tag="article">
              <span>03</span>
              <div>
                <h3>Show up for one small step</h3>
                <p>
                  Start a focus session, finish a task, and let your dashboard
                  reflect your progress.
                </p>
              </div>
            </Reveal>
          </div>
        </section>
        <section className="section faq-section" id="faq">
          <Reveal className="section-head">
            <span className="eyebrow pill">GOOD QUESTIONS</span>
            <h2>
              A little more clarity.
              <br />
              <em>Before you begin.</em>
            </h2>
          </Reveal>
          <Reveal className="faq-list">
            <details>
              <summary>
                Who is StudyTrack Manager for?
                <Plus className="landing-icon" aria-hidden="true" focusable="false" />
              </summary>
              <p>
                College students balancing assignments, exams, deadlines, and
                life outside the classroom. It helps you find a manageable next
                step when everything feels urgent.
              </p>
            </details>
            <details>
              <summary>
                How does assignment breakdown work?
                <Plus className="landing-icon" aria-hidden="true" focusable="false" />
              </summary>
              <p>
                Enter an assignment type and deadline to create an editable
                checklist and suggested study dates. This prototype uses
                planning templates; it does not connect to a live AI model.
              </p>
            </details>
            <details>
              <summary>
                Will my tasks and progress be saved?
                <Plus className="landing-icon" aria-hidden="true" focusable="false" />
              </summary>
              <p>
                The browser demo saves tasks and progress in this browser. In the
                signed-in workspace, StudyTrack Manager saves your plan and progress
                to your account so you can return to them after signing in again.
              </p>
            </details>
            <details>
              <summary>
                Does it send deadline reminders?
                <Plus className="landing-icon" aria-hidden="true" focusable="false" />
              </summary>
              <p>
                Your dashboard highlights upcoming and past-due work, and your
                planner shows suggested study dates. Email and push
                notifications are not enabled in this version.
              </p>
            </details>
            <details>
              <summary>
                Can I change the plan?
                <Plus className="landing-icon" aria-hidden="true" focusable="false" />
              </summary>
              <p>
                Absolutely. Edit an assignment’s details, choose a different
                deadline, and rebuild its suggested schedule. You can check off
                steps at your own pace.
              </p>
            </details>
          </Reveal>
        </section>
        <Reveal className="closing-section" tag="section">
          <div className="closing-glow" aria-hidden="true"></div>
          <span className="eyebrow">LESS PRESSURE. MORE POSSIBILITY.</span>
          <h2>
            You don’t need to do it all.
            <br />
            <em>Just take the next step.</em>
          </h2>
          <Link className="btn btn-white" href="/planner">
            Start with StudyTrack
          </Link>
        </Reveal>
      </main>
      <footer className="footer">
        <Link href="/" className="brand">
          <Image
            className="brand-logo"
            src="/assets/studytrack-logo.png"
            alt="STM — Smart Task Mentor"
            width={52}
            height={52}
            unoptimized
          />{" "}
          StudyTrack
        </Link>
        <span>
          © {new Date().getFullYear()} StudyTrack Manager. Made for your next
          chapter.
        </span>
        <a className="back-to-top" href="#main">
          Back to top <ArrowUp className="landing-icon" aria-hidden="true" focusable="false" />
        </a>
      </footer>
    </LandingInteractions>
  );
}
