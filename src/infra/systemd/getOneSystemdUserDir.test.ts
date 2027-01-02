import { getOneSystemdUserDir } from './getOneSystemdUserDir';

describe('getOneSystemdUserDir', () => {
  const before = process.env.HOME;
  afterEach(() => {
    process.env.HOME = before;
  });

  it("is under the home of whoever asks, where systemd looks for a person's units", () => {
    process.env.HOME = '/home/surfer';
    expect(getOneSystemdUserDir()).toEqual('/home/surfer/.config/systemd/user');
  });
});
