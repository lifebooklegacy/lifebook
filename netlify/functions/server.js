// Netlify serverless function wrapper for Express app
import serverless from 'serverless-http';
import app from '../../server.js'; // after transpiled build, server.js will be present

export const handler = serverless(app);
