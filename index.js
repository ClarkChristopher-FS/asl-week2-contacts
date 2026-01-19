const express = require('express');
const cors = require('cors');

const {
  ContactModel,
  Pager,
  sortContacts,
  filterContacts,
} = require('@jworkman-fs/asl');

const app = express();

app.use(cors());
app.use(express.json());

function parsePositiveInt(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

function getFilterHeaders(req) {
  const by = req.get('X-Filter-By');
  const op = req.get('X-Filter-Operator');
  const value = req.get('X-Filter-Value');

  if (!by && !op && !value) return null;
  if (!by || !op || !value) {
    return { error: 'Missing one or more filter headers: X-Filter-By, X-Filter-Operator, X-Filter-Value' };
  }

  return { by, op, value };
}

app.get('/v1/contacts', (req, res) => {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 10);

    const sortBy = (req.query.sort || 'id').toString();
    const direction = (req.query.direction || 'asc').toString().toLowerCase();
    const safeDirection = direction === 'desc' ? 'desc' : 'asc';

    // Start from model data (copy so helper functions can sort safely)
    let data = ContactModel.index().slice();

    // Filtering via headers
    const filter = getFilterHeaders(req);
    if (filter?.error) return res.status(400).json({ error: filter.error });
    if (filter) {
      data = filterContacts(filter.by, filter.op, filter.value, data);
    }

    // Sorting via query string
    data = sortContacts(data, sortBy, safeDirection);

    // Pagination
    const pager = new Pager(data, page, limit);
    const results = pager.results();

    return res.json(results);
  } catch (err) {
    // Most of the course helpers throw meaningful errors, but for the API we keep it simple.
    return res.status(400).json({ error: err.message || 'Bad Request' });
  }
});

app.get('/v1/contacts/:id', (req, res) => {
  try {
    const contact = ContactModel.show(req.params.id);
    return res.json(contact);
  } catch (err) {
    return res.status(404).json({ error: 'Contact not found' });
  }
});

app.post('/v1/contacts', (req, res) => {
  try {
    const created = ContactModel.create(req.body || {});
    return res
      .status(303)
      .set('Location', `/v1/contacts/${created.id}`)
      .end();
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Bad Request' });
  }
});

app.put('/v1/contacts/:id', (req, res) => {
  try {
    ContactModel.update(req.params.id, req.body || {});
    return res.status(204).end();
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Bad Request' });
  }
});

app.delete('/v1/contacts/:id', (req, res) => {
  try {
    ContactModel.remove(req.params.id);
    return res.status(204).end();
  } catch (err) {
    return res.status(404).json({ error: 'Contact not found' });
  }
});

// Fallback 404 (needed for the "Server is reachable" test)
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

const PORT = 8080;
app.listen(PORT, () => {
  console.log(`ASL Contacts API listening on http://localhost:${PORT}`);
});
