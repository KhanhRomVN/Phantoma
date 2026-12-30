import { useEffect, useState } from 'react';
import { resolveServiceBaseUrl } from '@renderer/utils/resolve-service-base-url';

/** URL của AIWeb2API lấy từ Gateway; rỗng khi backend chưa đăng ký. Hỏi lại mỗi 5s để theo kịp port mới. */
export const useBackendUrl = (): string => {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let alive = true;
    const load = () =>
      resolveServiceBaseUrl('aiweb2api')
        .then((next) => alive && setUrl(next))
        .catch(() => alive && setUrl(''));
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  return url;
};