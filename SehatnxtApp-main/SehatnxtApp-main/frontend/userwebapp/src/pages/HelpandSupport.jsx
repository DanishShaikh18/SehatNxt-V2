import React from 'react';
import { Phone, Mail, MessageCircle } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import ProtectedRoute from '../components/ProtectedRoute';

const HelpandSupport = () => {
  const contactInfo = [
    {
      icon: <Phone className="w-6 h-6 text-blue-600" />,
      title: 'Call Us',
      value: '+91 9627730711',
      link: 'tel:+919627730711',
    },
    {
      icon: <Mail className="w-6 h-6 text-blue-600" />,
      title: 'Email Support',
      value: 'support@sehatnxt.com',
      link: 'mailto:support@sehatnxt.com',
    },
  ];

  const faqs = [
    {
      q: 'How do I book a queue token?',
      a: "Search for your doctor or clinic on the home screen and click on 'Get Token'. Your live position will be visible on your dashboard.",
    },
    {
      q: 'What if I am late for my turn?',
      a: 'Please call us immediately at the support number provided above so we can coordinate with the clinic to adjust your slot.',
    },
    {
      q: 'Can I cancel my token?',
      a: "Yes, you can cancel your token directly from the 'My Tokens' section before your turn arrives.",
    },
  ];

  return (
    <ProtectedRoute>
      <div className="flex flex-col min-h-screen bg-gray-50">
        <Header variant="compact" title="Help & Support" subtitle="Contact & FAQs" showBack />

        <div className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-28">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {contactInfo.map((item, index) => (
              <a
                key={index}
                href={item.link}
                className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center space-x-4 hover:shadow-md transition-shadow"
              >
                <div className="bg-blue-50 p-3 rounded-full">{item.icon}</div>
                <div>
                  <p className="text-sm text-gray-500 font-medium">{item.title}</p>
                  <p className="text-lg font-bold text-gray-900">{item.value}</p>
                </div>
              </a>
            ))}
          </div>

          <div className="mt-12">
            <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
              <MessageCircle className="mr-2 text-blue-600 shrink-0" /> Frequently Asked Questions
            </h2>
            <div className="space-y-4">
              {faqs.map((faq, index) => (
                <div key={index} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <h3 className="font-bold text-gray-900 mb-2">{faq.q}</h3>
                  <p className="text-gray-600 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-12 bg-orange-50 border border-orange-100 p-6 rounded-xl">
            <p className="text-sm text-orange-800 leading-relaxed">
              <strong>Emergency Note:</strong> Sehat Nxt is a queue management platform. In case of a medical emergency,
              please contact your nearest hospital or emergency services immediately.
            </p>
          </div>
        </div>

        <Footer />
      </div>
    </ProtectedRoute>
  );
};

export default HelpandSupport;
