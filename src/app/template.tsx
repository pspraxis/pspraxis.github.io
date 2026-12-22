"use client";

import React from "react";
import { motion } from "framer-motion";

/** Route transition: each sector drifts up into place. (No filter/transform is left behind, so fixed-position children keep working.) */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
