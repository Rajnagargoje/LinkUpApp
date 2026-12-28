// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom/extend-expect';

// Mock matchMedia (jsdom does not implement it). Include the full
// MediaQueryList surface app code uses: ThemeContext calls
// addEventListener/removeEventListener('change', ...), older code may use
// addListener/removeListener, and Ionic may read media/onchange/dispatchEvent.
window.matchMedia =
  window.matchMedia ||
  function (query: string): MediaQueryList {
    return {
      matches: false,
      media: query,
      onchange: null,
      addListener: function () {},
      removeListener: function () {},
      addEventListener: function () {},
      removeEventListener: function () {},
      dispatchEvent: function () {
        return false;
      },
    } as MediaQueryList;
  };
