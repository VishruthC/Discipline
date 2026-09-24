# ANTI-VIBECODING / HUMAN-DESIGNED PRODUCT STANDARD

This project must be developed and maintained as a **deliberately engineered, human-designed product**.

The goal is NOT to make the application look impressive through visual effects.
The goal is to make it feel like a product designed and engineered by an experienced product team that deeply understands the users, domain, and workflows.

Treat this document as a **permanent development constraint**.

---

# 1. PRIMARY RULE
Before implementing anything, ask:
> **Would an experienced product designer and engineer intentionally build this this way?**

If the answer is unclear, simplify it.
Never add UI merely because:
* it looks modern
* AI-generated templates commonly use it
* it fills empty space
* it makes a screenshot look impressive
* another SaaS application uses it
* a component library provides it

Every component must have a reason to exist.

---

# 2. NO GENERIC AI/SaaS DESIGN
Do NOT use generic AI-generated dashboard aesthetics.
Avoid:
* generic SaaS layouts
* dashboard template patterns
* gradient backgrounds
* excessive blue/purple gradients
* "AI-powered" visual language
* decorative blobs
* floating abstract shapes
* meaningless illustrations
* excessive glassmorphism
* excessive rounded cards
* excessive shadows
* excessive badges
* excessive icons
* oversized statistics
* giant hero sections
* unnecessary charts

The product must not look interchangeable with another AI-generated SaaS application.

---

# 3. DESIGN FROM THE USER'S TASK
Never begin with:
> "What components should this page contain?"

Begin with:
> "What is the user trying to accomplish?"

Then determine:
```text
User
↓
Goal
↓
Task
↓
Required information
↓
Action
↓
Outcome
```
Only then design the interface.

---

# 4. DOMAIN FIRST, UI SECOND
The application is a **college Discipline Monitoring System**.
Do not treat it as generic case-management software.

The UI must understand concepts such as:
* Student
* Faculty
* Discipline Committee
* Administrator
* Violation
* Incident
* Case
* Evidence
* Student Response
* Hearing
* Decision
* Disciplinary Action
* Case Timeline
* Deadline
* Resolution

Use domain-specific language.
Avoid generic labels such as:
* Item
* Record
* Ticket
* Customer
* Task
unless technically necessary.

---

# 5. NO "EVERYTHING IS A CARD"
Do not put every piece of information inside a rounded rectangle.
Choose the appropriate information structure:

### Use a list when:
Items need to be scanned.

### Use a table when:
Multiple records need comparison.

### Use a timeline when:
Events need chronological understanding.

### Use a form when:
Information needs to be entered.

### Use a card when:
A conceptual group genuinely benefits from separation.

### Use plain typography when:
No container is necessary.
Whitespace is a valid design element.

---

# 6. NO FAKE METRICS
Never invent dashboard metrics simply to make a page look complete.
Every metric must answer:
> **What decision or action does this help the user make?**

Prefer useful information such as:
* Cases requiring response
* Overdue cases
* Pending decisions
* Upcoming hearings
* Active cases

Avoid meaningless metrics such as:
* "System efficiency"
* "Productivity score"
* "Engagement"
* arbitrary percentages
unless they have a clearly defined domain purpose.

---

# 7. NO FAKE AI
Do not add AI features simply because AI is fashionable.
Never create unsupported concepts such as:
* AI discipline score
* AI guilt prediction
* AI punishment recommendation
* student risk score
* behavioral prediction

The system must never pretend that an arbitrary algorithm can make institutional disciplinary judgments.

Automation may assist with:
* reminders
* notifications
* overdue detection
* workflow validation
* duplicate detection
* reporting

Human institutional authority remains responsible for disciplinary decisions.

---

# 8. NO VISUAL NOISE
The interface should remain visually quiet.
Do not make everything:
* bold
* colorful
* animated
* outlined
* highlighted
* boxed

If everything has emphasis, nothing has emphasis.
Create hierarchy through:
* typography
* spacing
* position
* contrast
* restrained color
* grouping

---

# 9. RESTRAINED COLOR
Use a small, intentional color system.
Color should communicate:
* interaction
* status
* warning
* success
* error
* important information

Do not use colors as decoration.
Do not create a different bright color for every category.
Do not use gradients unless there is an extremely strong product-specific reason.

---

# 10. RESTRAINED RADIUS
Do not apply large rounded corners to everything.
Establish a consistent radius hierarchy.
Different components may use different radii according to their function.

---

# 11. RESTRAINED SHADOWS
Prefer:
1. spacing
2. borders
3. surface contrast
before shadows.

Use elevation only when it communicates something meaningful.
Do not make every component appear to float.

---

# 12. TYPOGRAPHY MUST CREATE HIERARCHY
Do not make everything the same weight.
Use clear levels:
```text
Page title
Section heading
Primary information
Secondary information
Metadata
Supporting information
```
Do not compensate for poor hierarchy with boxes and colors.

---

# 13. NO GIANT HERO SECTIONS
This is an application, not a marketing website.
Users should reach their actual work quickly.
Instead show:
> **Cases requiring your attention**
or the relevant task.

---

# 14. NO DECORATIVE UI
Every element must pass:
> **What does this help the user do or understand?**

If the answer is:
> "It makes the dashboard look nicer."
remove it.

---

# 15. ICON DISCIPLINE
Use one consistent icon system.
Icons should improve recognition or navigation.
Do not place icons:
* beside every heading
* inside every card
* beside every sentence
* purely for decoration
Never mix unrelated icon styles.

---

# 16. NO EMOJI UI
Do not use emojis as primary interface design.
Use a consistent professional icon system.

---

# 17. NO MODAL EVERYTHING
Do not turn every interaction into a modal.
Use:
### Page
For complex workflows.
### Dialog
For focused decisions or confirmations.
### Sheet
For contextual/secondary information.
### Inline interaction
For simple changes.
Do not create nested modal workflows.

---

# 18. FORMS MUST REFLECT HUMAN WORK
Do not create giant database forms.
Group fields according to the user's mental model.
The form should feel like completing a real institutional report, not filling a database row.

---

# 19. DESIGN FOR ERRORS
Real users make mistakes.
Every important workflow must handle validation, authorization, failure, network issues, etc.
Design for meaningful failure, not just the happy path.

---

# 20. DESIGN FOR EMPTY STATES
Never rely on:
> No data.
Instead communicate what is empty, why it matters, and what the user can do.
Keep it simple. No cartoon illustrations.

---

# 21. DESIGN FOR LONG DATA
The UI must survive ugly real-world content (long names, missing evidence, etc.).

---

# 22. DESIGN FOR REAL DATA VOLUME
Test with 0, 1, 10, 50, 100+ records. The UI should remain usable.

---

# 23. NO DESKTOP-FIRST LAZINESS
Responsive design is not just shrinking everything. Each viewport requires appropriate information architecture. The mobile experience must feel intentionally designed.

---

# 24. NO HORIZONTAL SCROLLING BUGS
Fix the actual cause of overflow. Tables may scroll horizontally only when data genuinely requires it.

---

# 25. NO MAGIC NUMBERS
Avoid arbitrary positioning. Prefer flexbox, grid, and intrinsic sizing.

---

# 26. NO FIXED-HEIGHT UI UNLESS NECESSARY
Prefer content-driven sizing.

---

# 27. USE A REAL DESIGN SYSTEM
Create and reuse tokens and components. Do not independently reinvent the same component on every page.

---

# 28. NO COMPONENT DUPLICATION
Reuse existing components. Consolidate where appropriate.

---

# 29. NO CSS OVERRIDE SPAGHETTI
Avoid solving problems through endless overrides or `!important`.

---

# 30. NO BUSINESS LOGIC IN PRESENTATION
Keep responsibilities separated.

---

# 31. NO FRONTEND-ONLY SECURITY
Authorization must be enforced by the backend/database.

---

# 32. PRESERVE ROLE SEPARATION
Design around the role's actual responsibility (Student, Faculty, Committee, Admin).

---

# 33. NO NAVIGATION OVERLOAD
Group functionality according to actual user tasks.

---

# 34. NO FAKE PERSONALIZATION
Personalization should communicate useful context, not meaningless greetings.

---

# 35. NO MARKETING LANGUAGE INSIDE THE PRODUCT
Use clear human language, not SaaS marketing hype.

---

# 36. USE NATURAL DOMAIN LANGUAGE
Prefer "Case", "Student Response", "Disciplinary Action", "Hearing".

---

# 37. INFORMATION MUST BE TRACEABLE
Important information should answer Who, What, When, Why, What happens next.

---

# 38. DO NOT AUTOMATE HUMAN JUDGMENT
The software facilitates institutional processes. It does not independently decide outcomes.

---

# 39. AUDIT EVERYTHING IMPORTANT
Important actions should be traceable, and the UI should make this history understandable.

---

# 40. DON'T HIDE IMPORTANT ACTIONS
Information requiring action gets priority.

---

# 41. DON'T OVERUSE TOASTS
Use feedback appropriate to the operation. Important state changes should be visible in the actual interface.

---

# 42. MOTION MUST HAVE PURPOSE
Animation should communicate transition, state change, feedback, or hierarchy. Respect prefers-reduced-motion.

---

# 43. PERFORMANCE IS PART OF UX
Do not sacrifice performance for aesthetics.

---

# 44. ACCESSIBILITY IS NOT OPTIONAL
Implement semantic HTML, keyboard navigation, visible focus, etc.

---

# 45-47. REAL RESPONSIVE & VISUAL QA WITH REALISTIC DATA
Test across viewports and with realistic, ugly data variations.

---

# 48-49. DON'T OVERENGINEER OR UNDERENGINEER
Use the simplest architecture that correctly solves the problem while maintaining appropriate separation of concerns.

---

# 50. DOCUMENT IMPORTANT DECISIONS
Document why unusual design or architectural decisions are made.

---

# 51-53. THE HUMAN DESIGN TEST & FINAL DEFINITION OF DONE
The application should feel like a carefully designed institutional product.
Optimize for being clear, intentional, trustworthy, restrained, useful, accessible, responsive, maintainable, and genuinely pleasant to use.
Clarity > Decoration. Purpose > Novelty. Consistency > Variety. Usability > Screenshots. Accessibility > Visual tricks. Real workflows > Demo flows. Human judgment > Automated assumptions. Quality > Quantity.
