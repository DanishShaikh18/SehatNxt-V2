import React from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';

const PrivacyScreen = () => {
    return (
        <div className="flex flex-col bg-white min-h-screen">
            <Header />
            <div className="flex-1 w-full max-w-4xl mx-auto px-6 py-12 pb-24">

                {/* Title & Metadata */}
                <h1 className="text-[32px] md:text-[40px] font-[900] text-slate-900 tracking-tight leading-tight mb-2">Privacy Policy</h1>
                <p className="text-sm font-semibold text-slate-400 mb-8 uppercase tracking-wider">Version V1.0 | Effective Date: 12 April, 2026</p>

                <div className="text-slate-600 space-y-8 text-[16px] md:text-[17px] leading-relaxed">

                    {/* Section 1 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">1. Introduction</h2>
                        <p>Sehat Nxt values your privacy and is committed to protecting your personal information. This Privacy Policy explains how we collect, use, store, and protect your data when you use the Sehat Nxt platform, including mobile application and website. By using Sehat Nxt, you consent to the practices described in this Privacy Policy.</p>
                    </section>

                    {/* Section 2 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">2. Information We Collect</h2>
                        <div className="space-y-4">
                            <div>
                                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide">2.1 Personal Information</h3>
                                <p>Name, Phone number, Email address, Age or date of birth, Gender, Profile details.</p>
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide">2.2 Health and Appointment Information</h3>
                                <p>Doctor selected, Clinic selected, Appointment details, Token number and queue position, Consultation and prescription data.</p>
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide">2.3 Professional Information (Doctors/Clinics)</h3>
                                <p>Doctor qualifications, Medical registration details, Clinic name and address, Supporting verification documents.</p>
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide">2.4 Technical Information</h3>
                                <p>Device information, IP address, App usage data, Log data, Crash reports.</p>
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide">2.5 Location Information</h3>
                                <p>Approximate location may be collected for clinic discovery and service improvement.</p>
                            </div>
                        </div>
                    </section>

                    {/* Section 3 & 4 */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">3. How We Collect Data</h2>
                        <p>We collect information when you create an account, book appointments, use live queue tracking, join or manage a clinic, or interact with platform features.</p>

                        <h2 className="text-xl font-black text-slate-800 mt-6 mb-3">4. Use of Information</h2>
                        <ul className="list-disc pl-5 space-y-1">
                            <li>Provide appointment booking and token generation</li>
                            <li>Enable live queue tracking</li>
                            <li>Facilitate doctor and clinic workflows</li>
                            <li>Display prescriptions and improve platform performance</li>
                            <li>Communicate updates, notifications, and ensure platform security</li>
                        </ul>
                    </section>

                    {/* Sections 5 - 13 */}
                    <section className="space-y-4">
                        <div>
                            <h3 className="font-bold text-slate-800">5. Health Data Handling</h3>
                            <p>Health-related data may be processed to enable consultation workflows. Sehat Nxt acts only as a technology platform and does not validate or verify medical decisions made by doctors.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">6. Data Sharing</h3>
                            <p>We may share your data with Doctors and clinics, authorized clinic staff, service providers (payment gateways, cloud hosting), and legal authorities if required by law. We do not sell personal data to third parties.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">7. Data Storage and Security</h3>
                            <p>We implement security measures including secure servers, access control, and encryption. However, users acknowledge that no system is completely secure.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">8. Data Retention</h3>
                            <p>We retain data only as long as necessary for services, legal compliance, and audits. Some data may be retained after deletion if required by law.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">9. User Rights</h3>
                            <p>Users may request to access, update, or delete their data, subject to legal or operational requirements.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">10. Cookies and Tracking</h3>
                            <p>We use cookies to improve user experience and maintain session data. You can control these through browser settings.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">11. Third Party Services</h3>
                            <p>We use third-party services for payments and analytics and are not responsible for their privacy practices.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">12. Children</h3>
                            <p>Sehat Nxt is not intended for independent use by minors without guardian supervision.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800">13. Policy Updates</h3>
                            <p>This policy may be updated. Continued use of the platform constitutes acceptance of updated terms.</p>
                        </div>
                    </section>

                    {/* Contact Section */}
                    <section className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
                        <h2 className="text-xl font-black text-blue-900 mb-3">14. Contact</h2>
                        <p className="text-blue-800">For any privacy-related queries, contact:</p>
                        <p className="font-bold mt-2">Email: support@sehatnxt.com</p>
                        <p className="font-bold">Phone: +91 9627730711</p>
                    </section>

                    {/* Consent */}
                    <section>
                        <h2 className="text-xl font-black text-slate-800 mb-3">15. Consent</h2>
                        <p className="font-medium text-slate-700">By using Sehat Nxt, you acknowledge and agree to this Privacy Policy.</p>
                    </section>

                </div>
            </div>
            <Footer />
        </div>
    );
};

export default PrivacyScreen;