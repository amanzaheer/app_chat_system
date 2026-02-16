import React, { useEffect, useState } from "react";
import axios from "axios";

const LOCAL_BASE = "http://localhost:5000"; // backend local server
const LIVE_BASE = "http://localhost:5000"; // live URL, update if different

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ name: "", description: "" });
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState(null);

  // ================== FETCH PROJECTS ==================
  const fetchProjects = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${LOCAL_BASE}/project/getProjects`);
      setProjects(res.data);
      setError(null);
    } catch (err) {
      console.error("Fetch projects error:", err.response || err.message);
      setError("Failed to fetch projects. Check backend or CORS.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  // ================== ADD / UPDATE PROJECT ==================
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editId) {
        // UPDATE
        await axios.put(`${LIVE_BASE}/project/${editId}`, formData);
      } else {
        // ADD
        await axios.post(`${LOCAL_BASE}/project/addProject`, formData);
      }
      setFormData({ name: "", description: "" });
      setEditId(null);
      fetchProjects();
    } catch (err) {
      console.error("Submit error:", err.response || err.message);
      setError("Failed to submit project.");
    }
  };

  const handleEdit = async (id) => {
    try {
      const res = await axios.get(`${LOCAL_BASE}/project/${id}`);
      setFormData({
        name: res.data.name,
        description: res.data.description,
      });
      setEditId(id);
    } catch (err) {
      console.error("Get project by ID error:", err.response || err.message);
      setError("Failed to get project details.");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this project?")) return;

    try {
      await axios.delete(`${LOCAL_BASE}/project/${id}`);
      fetchProjects();
    } catch (err) {
      console.error("Delete project error:", err.response || err.message);
      setError("Failed to delete project.");
    }
  };

  return (
    <div style={{ padding: "20px", fontFamily: "sans-serif" }}>
      <h2>Projects</h2>

      {error && <p style={{ color: "red" }}>{error}</p>}

      <form onSubmit={handleSubmit} style={{ marginBottom: "20px" }}>
        <input
          type="text"
          placeholder="Project Name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          required
          style={{ width: "300px", padding: "5px", marginBottom: "10px" }}
        />
        <br />
        <textarea
          placeholder="Description"
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          required
          style={{ width: "300px", height: "80px", padding: "5px", marginBottom: "10px" }}
        />
        <br />
        <button type="submit" style={{ padding: "5px 15px" }}>
          {editId ? "Update Project" : "Add Project"}
        </button>
        {editId && (
          <button
            type="button"
            onClick={() => {
              setFormData({ name: "", description: "" });
              setEditId(null);
            }}
            style={{ marginLeft: "10px", padding: "5px 10px" }}
          >
            Cancel
          </button>
        )}
      </form>

      {loading ? (
        <p>Loading projects...</p>
      ) : projects.length === 0 ? (
        <p>No projects found</p>
      ) : (
        <table border="1" cellPadding="10" width="100%" style={{ borderCollapse: "collapse" }}>
          <thead style={{ background: "#f0f0f0" }}>
            <tr>
              <th>Name</th>
              <th>Description</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project._id}>
                <td>{project.name}</td>
                <td>{project.description}</td>
                <td>
                  <button onClick={() => handleEdit(project._id)}>Edit</button>
                  &nbsp;
                  <button onClick={() => handleDelete(project._id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
