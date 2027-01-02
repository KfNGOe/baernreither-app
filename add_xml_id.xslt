<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
    <!-- Identity transform -->
    <xsl:template match="@*|node()">
        <xsl:copy>
            <xsl:apply-templates select="@*|node()"/>
        </xsl:copy>
    </xsl:template>

    <!-- Add tei_att.global.attribute.xmlid to each <element> -->
    <xsl:template match="element">
        <xsl:copy>
            <xsl:apply-templates select="@*"/>
            <xsl:if test="not(ref[@name='tei_att.global.attribute.xmlid'])">
                <ref name="tei_att.global.attribute.xmlid"/>
            </xsl:if>
            <xsl:apply-templates select="node()"/>
        </xsl:copy>
    </xsl:template>
</xsl:stylesheet>