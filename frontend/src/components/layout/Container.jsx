import React from 'react'

const Container = ({ children, className = '', noMobileMargin = false, style, ...props }) => {
   const mergedStyle = noMobileMargin ? { paddingInline: 0, ...style } : style

   return (
      <div className={`container ${className}`.trim()} style={mergedStyle} {...props}>
         {children}
      </div>
   )
}

export default Container