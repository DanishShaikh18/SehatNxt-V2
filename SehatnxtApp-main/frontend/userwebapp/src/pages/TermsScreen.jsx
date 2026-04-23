import React from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';

const TermsScreen = () => {
    return (
        <div className="flex flex-col bg-white min-h-screen">
            <Header />
            <div className="flex-1 w-full max-w-4xl mx-auto px-6 py-12 pb-24">
                {/* Title & Metadata */}
                <h1 className="text-[32px] md:text-[40px] font-[900] text-slate-900 tracking-tight leading-tight mb-2">Terms and Conditions</h1>
                <p className="text-sm font-semibold text-slate-400 mb-8 uppercase tracking-wider">Version V1.0 | Effective Date: 12 April, 2026</p>

                <div className="text-slate-600 space-y-8 text-[16px] md:text-[17px] leading-relaxed">

                    {/* Section 1 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">1. Definitions</h2>
                        <ul className="space-y-2 list-none">
                            <li><strong className="text-slate-800">“Platform”</strong> means Sehat Nxt including its mobile application, website, and associated systems.</li>
                            <li><strong className="text-slate-800">“User”</strong> means any person accessing or using the Platform including patients, doctors, or clinic staff.</li>
                            <li><strong className="text-slate-800">“Doctor”</strong> means a medical practitioner using the Platform to provide consultation services.</li>
                            <li><strong className="text-slate-800">“Clinic”</strong> means any healthcare facility onboarded on the Platform.</li>
                            <li><strong className="text-slate-800">“Services”</strong> mean appointment booking, token generation, live queue tracking, and prescription display features offered through the Platform.</li>
                        </ul>
                    </section>

                    {/* Section 2 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">2. Nature of Platform</h2>
                        <p>2.1 Sehat Nxt is a technology platform that facilitates interaction between Users and Doctors or Clinics.</p>
                        <p>2.2 Sehat Nxt does not provide medical advice, diagnosis, or treatment.</p>
                        <p>2.3 All consultations, diagnoses, and treatments are provided solely by independent Doctors and Clinics.</p>
                        <p>2.4 Nothing on the Platform shall be interpreted as medical advice or a substitute for professional medical consultation.</p>
                    </section>

                    {/* Section 3 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">3. User Eligibility and Responsibilities</h2>
                        <p>3.1 The User must provide accurate, complete, and updated information at all times.</p>
                        <p>3.2 The User must be at least eighteen years of age or use the Platform under the supervision of a legal guardian.</p>
                        <p>3.3 The User shall not misuse the Platform or attempt to disrupt its functioning.</p>
                        <p>3.4 The User shall not create fake bookings, manipulate token flow, or interfere with clinic operations.</p>
                        <p>3.5 Sehat Nxt reserves the right to suspend or terminate access in case of misuse or violation of these Terms.</p>
                    </section>

                    {/* Section 4 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">4. Doctor and Clinic Responsibility</h2>
                        <p>4.1 Doctors and Clinics are independent entities and are solely responsible for the services provided by them.</p>
                        <p>4.2 Sehat Nxt performs limited onboarding verification and does not guarantee the accuracy of medical advice or treatment.</p>
                        <p>4.3 Sehat Nxt shall not be responsible for any medical outcomes arising from consultations.</p>
                    </section>

                    {/* Section 5 & 6 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">5. Appointment and Token System</h2>
                        <p>5.1 Users may book appointments and receive a token number for consultation.</p>
                        <p>5.2 The token system operates on a dynamic queue basis and is not time-slot guaranteed.</p>
                        <p>5.3 Users acknowledge that consultation timing is approximate and may vary due to operational factors.</p>
                        <p>5.4 Delays may occur due to patient load, emergencies, or clinic-side decisions.</p>

                        <h2 className="text-xl font-black text-slate-800 mt-6 mb-3">6. Live Queue Tracking</h2>
                        <p>6.1 The Platform provides real-time or near real-time queue visibility for user convenience.</p>
                        <p>6.2 The information displayed may include current token, upcoming tokens, and user position.</p>
                        <p>6.3 Sehat Nxt does not guarantee absolute accuracy of real-time updates.</p>
                        <p>6.4 Queue changes may occur due to manual adjustments by clinic staff.</p>
                    </section>

                    {/* Section 7 - 10 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">7. Clinic Operations and Walk-in Management</h2>
                        <p>7.1 Clinics may add or manage patients manually including walk-in patients.</p>
                        <p>7.2 Queue order may be modified by authorized clinic staff.</p>
                        <p>7.3 Sehat Nxt shall not be responsible for any changes made at the clinic level.</p>

                        <h2 className="text-xl font-black text-slate-800 mt-6 mb-3">8. Payments and Refunds</h2>
                        <p>8.1 Consultation fees are determined by Doctors or Clinics.</p>
                        <p>8.2 Payments, if applicable, may be processed through third-party payment gateways.</p>
                        <p>8.3 Refunds and cancellations are subject to the respective clinic or doctor policies.</p>
                        <p>8.4 Sehat Nxt shall not be responsible for payment disputes between Users and Clinics or Doctors.</p>
                    </section>

                    {/* Remaining Sections */}
                    <section className="space-y-4">
                        <div>
                            <h3 className="font-bold text-slate-800">9. Prescriptions</h3>
                            <p>Prescriptions available on the Platform are generated by Doctors. Sehat Nxt only stores/displays them and is not responsible for medical errors, dosage issues, or treatment outcomes.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">10. Platform Availability</h3>
                            <p>Sehat Nxt does not guarantee uninterrupted or error-free operation. The Platform may be temporarily unavailable due to maintenance or technical issues.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">11. Limitation of Liability</h3>
                            <p>Sehat Nxt shall not be liable for any indirect or consequential damages, medical outcomes, consultation delays, or clinic-side management issues. Any liability shall be limited to the amount paid by the User for the specific service.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">12. Intellectual Property</h3>
                            <p>All rights related to the Platform including software, design, branding, and system logic are owned by Sehat Nxt. Users shall not reproduce or exploit any part without permission.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">13. Termination</h3>
                            <p>Sehat Nxt reserves the right to suspend or terminate User access at its discretion, particularly due to misuse, policy violation, or fraudulent activity.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">14. Modification of Terms</h3>
                            <p>Sehat Nxt reserves the right to modify these Terms at any time. Continued use of the Platform constitutes acceptance of updated Terms.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">15. Governing Law and Jurisdiction</h3>
                            <p>These Terms shall be governed by the laws of India. All disputes shall be subject to the exclusive jurisdiction of the courts located in Maharashtra, India.</p>
                        </div>
                    </section>

                    {/* Acceptance */}
                    <div className="bg-slate-100 p-6 rounded-2xl mt-8">
                        <h2 className="text-xl font-black text-slate-800 mb-2">16. Acceptance</h2>
                        <p className="font-medium text-slate-700">By using Sehat Nxt, the User acknowledges that they have read, understood, and agreed to these Terms and Conditions.</p>
                    </div>

                </div>
            </div>
            <Footer />
        </div>
    );
};

export default TermsScreen;