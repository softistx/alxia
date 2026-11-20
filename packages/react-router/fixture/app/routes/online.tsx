import { manifestHref } from '@softistx/alxia-react-router/pwa';
import { useOnline } from '@softistx/alxia-react-router/pwa/react';

export default function Online() {
	const online = useOnline();
	return (
		<main>
			<p id="online">{online ? 'online' : 'offline'}</p>
			<p id="manifest">{manifestHref('en')}</p>
		</main>
	);
}
