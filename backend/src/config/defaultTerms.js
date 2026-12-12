// Default clause text, taken from the reference quotation.
const quotationTerms = [
  ['Scope of work', 'The services are limited to the scope agreed with the Client. Any change, extra feature, extra user, extra module, training or integration is outside this quotation and will be quoted and charged separately.'],
  ['Fees and GST', 'The total fee includes GST at the rate in force on the quotation date. If the GST rate or law changes, the Client will pay the difference. Third-party costs such as SMS, payment gateway, paid licences and cloud usage beyond the agreed scope are charged extra at actuals.'],
  ['Domain, database and app publishing', 'The first-year registration of the agreed domain name and the setup and use of the database for 12 months, within normal usage limits, are included in the price. The domain is registered through Neuronix and is transferred to the Client on written request after full payment. Renewal of the domain and hosting, and database or cloud usage beyond normal limits, are charged at actuals. Developer accounts and fees of app stores (such as Google Play and Apple App Store) are the Client\'s responsibility, and Neuronix is not responsible if a store rejects, delays or removes the app.'],
  ['Advance and payment', 'The advance is payable on acceptance of this quotation. Neuronix starts work only after the advance is received. The balance is payable as shown in the payment schedule. Overdue amounts carry interest at 18% a year, and Neuronix may suspend work or service until payment is made.'],
  ['Cancellation', 'The advance is not refundable if the Client cancels the order or the project for any reason. The parties agree that this amount is a fair estimate of Neuronix\'s loss from planning, reserving resources and turning away other work. If the Client cancels after work has begun, charges for work already done beyond the advance are also payable.'],
  ['Term and annual renewal', 'The service runs for 12 months from the date of go-live. It may be renewed each year at the renewal fee shown in the payment schedule plus applicable GST, provided there is no change in the system, that is, in its scope, features, modules, users, integrations or hosting. If there is any change, the renewal fee will be quoted as per the revised scope. Neuronix will send the renewal invoice about 15 days before expiry. If the renewal fee is not paid within 7 days after expiry, Neuronix may suspend the service.'],
  ['Client\'s duties', 'The Client will give accurate information, content, approvals and access on time, and will use the system lawfully. Delay by the Client extends the timelines and does not reduce the fee. Delivery dates are estimates only.'],
  ['Support', 'Support covers fixing defects in the delivered system during business hours (Monday to Saturday, 10 am to 6 pm). New features, content updates, training, data entry and changes caused by third-party platforms are chargeable.'],
  ['Intellectual property', 'Neuronix keeps all rights in its source code, tools, frameworks, designs and methods. The Client receives a non-exclusive, non-transferable right to use the system while the fees are paid. The Client\'s own data and content remain the Client\'s. No ownership passes to the Client unless Neuronix agrees in writing after full payment.'],
  ['Confidentiality and data', 'Each party will keep the other\'s non-public information confidential. The Client is responsible for the legality of the data it puts into the system, including consent of its own customers under the Digital Personal Data Protection Act, 2023, and for keeping its own backups and passwords.'],
  ['Limit of liability', 'The services are provided as they are, without any promise of uninterrupted or error-free operation or of any business result. Neuronix is not liable for indirect or consequential loss, loss of profit or data, or failure of third-party services such as hosting, internet, payment or messaging providers. Neuronix\'s total liability is limited to the fees the Client has actually paid in the previous 12 months.'],
  ['Suspension and termination', 'Neuronix may suspend or end the service by written notice if the Client does not pay, misuses the system or breaks these terms. No fee already paid is refunded. The Client may end the service by 30 days\' written notice, but no fee already paid or due for the current term is refunded or waived.'],
  ['TDS and taxes', 'If the Client deducts TDS, it must deposit it with the government on time and give Neuronix the certificate. Any shortfall caused by failure to do so is payable by the Client.'],
  ['General', 'Neuronix may name the Client as a customer. During the term the Client will not hire away Neuronix\'s staff. Once accepted, this quotation and these terms are the whole agreement for this order. Payment of the advance means the Client has accepted these terms. Services once supplied are not returnable.'],
  ['Law and disputes', 'These terms are governed by the laws of India. The parties will first try to settle a dispute by discussion within 15 days. Otherwise the courts at Vijayapura (Bijapur), Karnataka have exclusive jurisdiction, and Neuronix may go to them at any time for urgent relief or to recover dues.'],
].map(([title, body]) => ({ title, body }));

const offerTerms = [
  ['Probation and confirmation', 'Your employment is subject to the probation period stated above. Confirmation will be communicated in writing after a satisfactory review.'],
  ['Confidentiality', 'You will keep all Company and client information confidential during and after your employment and will not disclose it to anyone without written permission.'],
  ['Intellectual property', 'All work, code, designs and documents you create in the course of your employment belong to the Company.'],
  ['Conduct and policies', 'You will follow the Company\'s policies, code of conduct and security rules as updated from time to time.'],
  ['Notice period and termination', 'Either party may end the employment by giving 30 days\' written notice, or salary in lieu of notice. The Company may terminate without notice for misconduct or breach of confidentiality.'],
  ['Verification', 'This offer is subject to satisfactory verification of your documents, identity and references. Any false information may lead to withdrawal of this offer or termination.'],
].map(([title, body]) => ({ title, body }));

const mouClauses = [
  ['Intellectual Property', 'Each Party keeps ownership of the intellectual property it owned before this MOU or creates independently of it.'],
  ['Confidentiality and Data Protection', 'Each Party will keep confidential all non-public business, technical and personal information of the other that it learns in connection with this MOU and will use it only for the purposes of this MOU. These duties continue for five years after this MOU ends.'],
  ['Use of Names and Logos', 'A Party may use the other\'s name and logo only with prior written consent, and only in a factual way for the specific use approved.'],
  ['General Provisions', 'This MOU is the whole understanding between the Parties on this subject. It may be changed only by a written document signed by both Parties. Nothing in this MOU makes the Parties partners, joint venturers or agents of each other.'],
].map(([title, body]) => ({ title, body }));

const proposalTracks = [
  ['Full Stack Development', 'HTML, CSS and JavaScript; React for the front end; Node.js and REST APIs for the back end; MongoDB or MySQL databases; Git and deployment', 'College or student portal, e-commerce site, or booking system'],
  ['Cybersecurity', 'Networking and security basics; OWASP Top 10 web vulnerabilities; vulnerability assessment; secure coding; ethical and legal practice', 'Security assessment report of a web application, or a secure login system'],
  ['AI/ML Development', 'Python for data work; data cleaning and visualisation; machine learning with scikit-learn; introduction to deep learning and NLP; model deployment', 'Prediction or classification model, or an AI chatbot'],
  ['QA: Manual and Automation', 'SDLC and STLC; test cases and bug reports; Selenium test automation; API testing with Postman; test reporting', 'Complete test suite for a web application, with manual and automated tests'],
].map(([track, learn, sample]) => ({ track, learn, sample }));

const proposalSteps = [
  ['Enrolment', 'Students choose one track and register with the Institution\'s coordinator.'],
  ['Training on campus', 'Neuronix trainers deliver the concepts and hands-on sessions at your college, with labs and practice tasks.'],
  ['Project work', 'Each student or small team picks a project in the track and builds it with guidance, regular reviews and feedback from our trainers.'],
  ['Evaluation', 'A final review and project presentation, assessed on technical skill, project quality, problem-solving and teamwork.'],
  ['Certification', 'Internship and project completion certificates, and a project report for the Institution on request.'],
].map(([title, body]) => ({ title, body }));

const proposalSections = [
  ['Fees', 'The program fee is Rs 1,500 to Rs 2,000 per student, with the exact amount for each track and batch confirmed in writing with the Institution before enrolment. The fee covers training, project guidance and certification. Neuronix trainers travel to your college, so students do not need to travel to us.'],
  ['Responsibilities', 'Neuronix Technology will provide the trainers, the training content and project guidance, evaluate the projects and issue the certificates.\nThe Institution will nominate a coordinator, provide classrooms or labs with systems and internet access, enrol interested students, and allot suitable time for the sessions.'],
  ['Next Steps', 'If this proposal is acceptable, we request a convenient date to meet you, so that we can agree the tracks, batches, schedule and fees. We would be glad to start the program in the coming term and look forward to working with you.'],
].map(([title, body]) => ({ title, body }));

const proposalOfferings = [
  'Internship and training in four tracks: Full Stack Development, Cybersecurity, AI/ML Development, and QA (Manual and Automation).',
  'Our trainers come to your college and train the students on campus, with hands-on practice in every session.',
  'Each student completes a project in the chosen track, guided and reviewed by our trainers, which can be submitted as the BCA project and internship work, as the Institution\'s rules permit.',
  'Internship and project completion certificates from Neuronix Technology for students who complete the program.',
].join('\n');

module.exports = { quotationTerms, offerTerms, mouClauses, proposalTracks, proposalSteps, proposalSections, proposalOfferings };
