import { Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { FullScreenHint } from '../src/components/FullScreenHint';
import * as runtime from '../src/services/runtime';
import * as storage from '../src/services/storage';

jest.mock('../src/services/runtime', () => ({ needsFullScreenPermission: jest.fn() }));
jest.mock('../src/services/storage', () => ({ getFlag: jest.fn(), setFlag: jest.fn(async () => undefined) }));

beforeEach(() => jest.clearAllMocks());

describe('FullScreenHint', () => {
  it('non compare se il permesso non serve (iOS, Expo Go, Android < 14)', async () => {
    (runtime.needsFullScreenPermission as jest.Mock).mockReturnValue(false);
    await render(<FullScreenHint />);
    expect(screen.queryByText('Apri impostazioni')).toBeNull();
    expect(storage.getFlag).not.toHaveBeenCalled();
  });
  it('compare su Android 14+ finché non viene segnato come fatto', async () => {
    (runtime.needsFullScreenPermission as jest.Mock).mockReturnValue(true);
    (storage.getFlag as jest.Mock).mockResolvedValue(false);
    await render(<FullScreenHint />);
    expect(await screen.findByText('Apri impostazioni')).toBeTruthy();
    await fireEvent.press(screen.getByText('Fatto'));
    await waitFor(() => expect(storage.setFlag).toHaveBeenCalledWith('fullScreenHintDone'));
    await waitFor(() => expect(screen.queryByText('Apri impostazioni')).toBeNull());
  });
  it('non compare se già segnato come fatto', async () => {
    (runtime.needsFullScreenPermission as jest.Mock).mockReturnValue(true);
    (storage.getFlag as jest.Mock).mockResolvedValue(true);
    await render(<FullScreenHint />);
    await waitFor(() => expect(storage.getFlag).toHaveBeenCalled());
    expect(screen.queryByText('Apri impostazioni')).toBeNull();
  });
  it('Apri impostazioni apre le impostazioni di sistema dell\'app', async () => {
    (runtime.needsFullScreenPermission as jest.Mock).mockReturnValue(true);
    (storage.getFlag as jest.Mock).mockResolvedValue(false);
    const spy = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await render(<FullScreenHint />);
    await fireEvent.press(await screen.findByText('Apri impostazioni'));
    expect(spy).toHaveBeenCalled();
  });
});
