export function authErrorMessage(error, operation = 'signin') {
  if (error?.response) {
    if (operation === 'signin' && error.response.status === 401) return 'Incorrect email or password.';
    if (error.response.status >= 500) return 'The account service is temporarily unavailable. Please try again later.';
    const message = error.response.data?.error || error.response.data?.message;
    return typeof message === 'string' ? message : 'Unable to complete your request. Please try again.';
  }
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') return 'The account server took too long to respond. Please try again.';
  if (error?.request || error?.code === 'ERR_NETWORK' || error?.message === 'Network Error') return 'Cannot reach the account server. Please try again later.';
  return 'Unable to complete your request. Please try again.';
}
