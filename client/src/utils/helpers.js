export const TAX_RATE = 0.10;
export const EXCHANGE_RATE = 4100;
export const CURRENCY_USD = '$';
export const CURRENCY_KHR = '៛';

export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount || 0);
};

export const formatKHR = (amount) => {
  return new Intl.NumberFormat('km-KH', {
    maximumFractionDigits: 0
  }).format(amount || 0);
};

export const formatDualCurrency = (amount) => {
  const usd = amount || 0;
  const khr = usd * EXCHANGE_RATE;
  return `${CURRENCY_USD}${usd.toFixed(2)} (${formatKHR(khr)})`;
};

export const formatDate = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

export const formatDateTime = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};
