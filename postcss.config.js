import postcssGlobalData from '@csstools/postcss-global-data'
import postcssCustomMedia from 'postcss-custom-media'

// Makes the breakpoint tokens usable in every stylesheet: @media (--tablet-up) { ... }
export default {
  plugins: [postcssGlobalData({ files: ['./src/styles/breakpoints.css'] }), postcssCustomMedia()],
}
