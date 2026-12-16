require('dotenv').config();
const express = require('express');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'Public')));

const ALLOWED_COLLECTIONS = ['users', 'questions', 'answers', 'items'];
let cachedDb = null;

async function getDb() {
  if (cachedDb) return cachedDb;
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  cachedDb = client.db('cakraask_db');
  return cachedDb;
}

function buildFilter(id) {
  const filters = [{ id }, { nim: id }];
  if (ObjectId.isValid(id) && String(new ObjectId(id)) === id) {
    filters.push({ _id: new ObjectId(id) });
  }
  return { $or: filters };
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'Public', 'CakraAsk_v14.html'));
});

app.get('/api/:collection', async (req, res) => {
  const { collection } = req.params;
  if (!ALLOWED_COLLECTIONS.includes(collection)) {
    return res.status(400).json({ error: 'Collection tidak diizinkan' });
  }
  try {
    const db = await getDb();
    const docs = await db.collection(collection).find({}).sort({ _id: -1 }).toArray();
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/:collection', async (req, res) => {
  const { collection } = req.params;
  if (!ALLOWED_COLLECTIONS.includes(collection)) {
    return res.status(400).json({ error: 'Collection tidak diizinkan' });
  }
  try {
    const db = await getDb();
    const payload = { ...req.body };
    delete payload._id;
    const result = await db.collection(collection).insertOne(payload);
    res.status(201).json({ ...payload, _id: result.insertedId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/:collection/:id', async (req, res) => {
  const { collection, id } = req.params;
  if (!ALLOWED_COLLECTIONS.includes(collection)) {
    return res.status(400).json({ error: 'Collection tidak diizinkan' });
  }
  try {
    const db = await getDb();
    const payload = { ...req.body };
    delete payload._id;
    await db.collection(collection).updateOne(
      buildFilter(id),
      { $set: payload },
      { upsert: true }
    );
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/:collection/:id', async (req, res) => {
  const { collection, id } = req.params;
  if (!ALLOWED_COLLECTIONS.includes(collection)) {
    return res.status(400).json({ error: 'Collection tidak diizinkan' });
  }
  try {
    const db = await getDb();
    await db.collection(collection).deleteOne(buildFilter(id));
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;