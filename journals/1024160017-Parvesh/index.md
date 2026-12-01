# Weekly Progress Journal — Parvesh Lamba (Roll No: 1024160017)

**Project Name:** VeriHire (AI-Powered Resume Verification and Hiring Platform)
**Role:** ML & Full-Stack Developer

---

## Week 1 (Aug 3 - Aug 9): Project Selection & Requirement Analysis

* Participated in group discussions and brainstorming sessions to finalize the project idea.
* Contributed to defining the key objectives, features, and requirements of the VeriHire platform.
* Conducted preliminary research on the problem domain to understand existing solutions and identify the technologies and resources required for implementation.
* Analyzed the project requirements and outlined the necessary components for the development of the system.

## Week 2 (Aug 10 - Aug 16): ML Technology & Dataset Research

* Investigated suitable Machine Learning technologies and techniques for developing the resume verification and analysis components of VeriHire.
* Researched optimization techniques that could improve the efficiency, accuracy, and performance of the proposed algorithms.
* Compared potential approaches and identified the most appropriate ML methods based on the project requirements.
* Researched and evaluated available datasets to identify a suitable dataset for training and testing the model.

## Week 3 (Aug 17 - Aug 23): Project Proposal Development

* Drafted sections covering the Problem Statement, Project Scope, and Evaluation Metrics for the LaTeX project proposal.
* Contributed to defining the technical approach and methodology for implementing the VeriHire system.
* Documented the proposed ML-based verification process and its role within the overall system architecture.
* Reviewed the proposal content to ensure that the technical objectives and evaluation criteria were clearly defined.

## Week 4 (Aug 24 - Aug 30): Documentation Review & Project Presentation

* Collaborated with team members to proofread and refine the project proposal and presentation materials.
* Assisted in reviewing technical content, code blocks, and system documentation for consistency and correctness.
* Contributed to the preparation and compilation of DFD and Use Case diagrams representing the proposed system workflow.
* Worked on improving document formatting, structure, and presentation quality based on instructor feedback.
* Reviewed the final documentation to ensure that the project requirements and technical details were presented clearly.

## Week 5 — 31 August to 2 September

* Developed the basic backend structure for the VeriHire project.
* Created the basic frontend with **Login, Signup, and Dashboard** pages.
* Corrected and refined the **Use Case Diagram** according to the project requirements.
* Updated the **Data Flow Diagram (DFD)** to accurately represent the system workflow and data flow.

## Week 6 (Sep 3 - Sep 9): ML Model Development & Frontend-Backend Integration

* Continued development of the VeriHire frontend and backend components.
* Worked on connecting the authentication flow, including **Login and Signup**, with the backend.
* Developed and refined the dashboard structure to support the planned VeriHire workflow.
* Worked on the Machine Learning pipeline for resume/opportunity credibility analysis.
* Finalized the proposed ML approach involving **semantic text embeddings, structured feature encoding, feature fusion, and an MLP-based classification model**.
* Worked on integrating the ML analysis workflow with the overall VeriHire system architecture.
* Tested and refined different components to improve the consistency between the frontend, backend, and ML workflow.

## Week 7 (Sep 10 - Sep 16): UI Refinement, UML/DFD Finalization & System Integration

* Refined the VeriHire frontend interface to improve its overall visual appearance, readability, and consistency.
* Improved the dashboard and authentication screens with a cleaner and more professional UI structure.
* Continued backend development and integration of the authentication and application workflow.
* Finalized the **Use Case Diagram** by restructuring the user flow so that **Register/Login occurs before access to authenticated VeriHire features**.
* Refined the **DFD Level 0 and Level 1** diagrams to ensure that the system processes, data stores, and data flows accurately represent the implemented architecture.
* Worked on the **DFD Level 2 — ML Credibility Analysis** to document the detailed ML processing pipeline.
* Continued integration and testing of the frontend, backend, database, and ML components.
* Reviewed the overall system architecture and documentation to ensure consistency between the implemented features and the project diagrams.

## Week 8 (Sep 17 - Sep 23): Frontend Verification Flow & Result Design

* Continued refining the React application screens for the VeriHire verification workflow.
* Reviewed the Check Posting page and its simulated analysis response to identify the frontend changes needed for integration with the real backend.
* Refined the expected result presentation for the risk category, risk score, confidence/probability, detected suspicious signals, and recommended next action.
* Reviewed the Dashboard, History, and Analytics pages and identified the hardcoded sample data that would need to be replaced with backend responses.
* Coordinated the expected verification request and response fields with the backend and ML workstreams.
* Reviewed loading, validation, empty-result, and error-state requirements for the main verification flow.

## Week 9 (Sep 24 - Sep 30): Dashboard, History & Authentication Integration

* Continued refining the dashboard layout, including verification summaries, recent activity, risk distribution, and frequently detected signals.
* Reviewed the History page structure and the fields required to display verification records retrieved from persistent storage.
* Reviewed the Analytics page and identified which metrics should be populated by backend aggregation endpoints rather than static frontend constants.
* Worked on consistency across the Check Posting, Dashboard, History, Analytics, Settings, and Help pages.
* Reviewed the authentication flow and protected-page requirements so that authenticated users would reach the appropriate dashboard features.
* Coordinated API integration requirements with the backend workstream, including authentication state, loading indicators, and error handling.

## Week 10 (Oct 5 - Oct 11): Authentication & Protected-Route Preparation

* Reviewed the existing authentication flow and the requirements for protecting authenticated VeriHire pages and backend endpoints.
* Refined the signup and login workflow, including request validation and normalized email handling.
* Reviewed the use of bcrypt for password hashing and JWT for authenticated requests.
* Prepared the authentication integration requirements for the React application and backend routes.
* Coordinated the remaining authentication tasks with the backend and frontend workstreams.

## Project Work (Oct 12 - Oct 18): Authentication Backend Foundation

* Implemented the initial Node.js and Express authentication backend foundation.
* Added the Express application setup and mounted the authentication routes.
* Developed signup and login controller logic with input validation and normalized email handling.
* Integrated bcrypt password hashing and JWT token generation for user authentication.
* Added the Mongoose user model and database connection setup for persisting user accounts.
* Added backend configuration for JSON request parsing, cookie parsing, and frontend CORS access.
* Reviewed the authentication flow as the foundation for protected-route and frontend integration work.

## Project Work (Oct 26 - Oct 31): Protected Routes & Authentication Integration

* Continued the authentication-backend work and implemented protected-route handling for authenticated application features.
* Reviewed the token-validation flow and the handling of unauthorized requests.
* Coordinated the authentication changes with the frontend and backend branches before integration into the main project.
* Reviewed the login and signup flow to ensure that the authenticated application navigation followed the expected user journey.

## Project Work (Nov 23 - Nov 29): Application Testing & Integration Review

* Reviewed the application test cases for authentication, opportunity submission, verification-result display, and history access.
* Checked that protected application routes followed the expected authentication flow.
* Coordinated with the team to review the collaboration and deployment diagrams against the current application modules.
* Consolidated remaining authentication and frontend-integration issues for final validation.
