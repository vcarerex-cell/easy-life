import { useEffect, useState } from 'react';
import { initializeDatabase } from '../database/db';

export default function DatabaseTest() {
  const [status, setStatus] = useState('Connecting to database...');

  useEffect(() => {
    initializeDatabase()
      .then(() => setStatus('Database connected successfully!'))
      .catch((error) => {
        console.error(error);
        setStatus('Database connection failed.');
      });
  }, []);

  return null;
}
