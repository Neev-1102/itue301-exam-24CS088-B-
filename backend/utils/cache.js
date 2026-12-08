const NodeCache = require('node-cache');

// 60-second TTL cache for frequently read clinic resources
const cache = new NodeCache({ stdTTL: 60, checkperiod: 15 });

const DOCTORS_CACHE_KEY = 'doctors:all';

module.exports = {
  cache,
  DOCTORS_CACHE_KEY,
};
