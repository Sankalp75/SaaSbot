import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          AI Chatbot SaaS
        </h1>
        <p className="text-lg text-gray-600 mb-8 max-w-md">
          Build and deploy AI-powered customer support chatbots for any website.
          Charge clients monthly for your service.
        </p>
        <Link
          href="/dashboard"
          className="bg-blue-600 text-white px-6 py-3 rounded-lg text-lg font-medium hover:bg-blue-700"
        >
          Open Dashboard
        </Link>
      </div>
    </div>
  );
}
