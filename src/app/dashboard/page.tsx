'use client';

import { useState, useEffect } from 'react';

interface Project {
  id: string;
  name: string;
  website_url: string;
  api_key: string;
  subscription_status: string;
  created_at: string;
}

interface ChatLog {
  id: number;
  session_id: string;
  role: string;
  content: string;
  created_at: string;
}

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [chatLogs, setChatLogs] = useState<ChatLog[]>([]);
  const [showLogs, setShowLogs] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, []);

  async function fetchProjects() {
    const res = await fetch('/api/projects');
    const data = await res.json();
    setProjects(data);
  }

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, website_url: url }),
    });

    if (res.ok) {
      const project = await res.json();
      setProjects([project, ...projects]);
      setShowNew(false);
      setName('');
      setUrl('');
    }
    setLoading(false);
  }

  async function ingestContent(projectId: string) {
    setLoading(true);
    const res = await fetch(`/api/projects/${projectId}/ingest`, {
      method: 'POST',
    });
    const data = await res.json();
    alert(`Ingested ${data.pages} pages, ${data.chunks} chunks`);
    setLoading(false);
  }

  async function fetchChatLogs(projectId: string) {
    const res = await fetch(`/api/projects/${projectId}/logs`);
    if (res.ok) {
      const data = await res.json();
      setChatLogs(data);
      setShowLogs(true);
    }
  }

  async function subscribe(projectId: string) {
    const res = await fetch('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId }),
    });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    }
  }

  function getEmbedCode(projectId: string) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return `<script src="${appUrl}/api/widget?projectId=${projectId}" async></script>`;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Chatbot Dashboard</h1>
          <button
            onClick={() => setShowNew(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            New Project
          </button>
        </div>

        {showNew && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">New Project</h2>
            <form onSubmit={createProject} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2"
                  placeholder="My Business"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Website URL
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2"
                  placeholder="https://example.com"
                  required
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? 'Creating...' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="border px-4 py-2 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {selectedProject && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-lg font-semibold">{selectedProject.name}</h2>
                <p className="text-sm text-gray-500">{selectedProject.website_url}</p>
              </div>
              <button
                onClick={() => { setSelectedProject(null); setShowLogs(false); }}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="font-medium mb-2">API Key</h3>
                <code className="block bg-gray-100 p-2 rounded text-sm">
                  {selectedProject.api_key}
                </code>
              </div>

              <div>
                <h3 className="font-medium mb-2">Embed Code</h3>
                <code className="block bg-gray-100 p-2 rounded text-sm break-all">
                  {getEmbedCode(selectedProject.id)}
                </code>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => ingestContent(selectedProject.id)}
                  disabled={loading}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {loading ? 'Ingesting...' : 'Ingest Website Content'}
                </button>
                {selectedProject.subscription_status !== 'active' && (
                  <button
                    onClick={() => subscribe(selectedProject.id)}
                    className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
                  >
                    Subscribe - $29/mo
                  </button>
                )}
                <button
                  onClick={() => fetchChatLogs(selectedProject.id)}
                  className="border px-4 py-2 rounded-lg hover:bg-gray-50"
                >
                  View Chat Logs
                </button>
              </div>

              {showLogs && (
                <div className="mt-4 border-t pt-4">
                  <h3 className="font-medium mb-2">Recent Chats</h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {chatLogs.length === 0 ? (
                      <p className="text-sm text-gray-500">No chat logs yet</p>
                    ) : (
                      chatLogs.map((log) => (
                        <div
                          key={log.id}
                          className={`p-2 rounded text-sm ${
                            log.role === 'user'
                              ? 'bg-blue-50 ml-8'
                              : 'bg-gray-100 mr-8'
                          }`}
                        >
                          <span className="font-medium">
                            {log.role === 'user' ? 'User' : 'Bot'}:
                          </span>{' '}
                          {log.content}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Website
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Created
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {projects.map((project) => (
                <tr key={project.id}>
                  <td className="px-6 py-4 whitespace-nowrap font-medium">
                    {project.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {project.website_url}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        project.subscription_status === 'active'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {project.subscription_status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(project.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <button
                      onClick={() => setSelectedProject(project)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
              {projects.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    No projects yet. Create one to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
